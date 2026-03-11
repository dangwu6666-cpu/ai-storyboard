/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Clapperboard, Loader2, Wand2, FileText, AlignLeft, Settings, X, Save } from 'lucide-react';

const DEFAULT_SYSTEM_INSTRUCTION = `你是一个拥有多年经验的专业影视导演和分镜师。请根据用户提供的剧本，设计一套详细、专业、可执行的视频分镜脚本。

【核心要求】
1. 时长控制：每个分镜的时长必须严格控制在 6 秒以内，节奏紧凑。
2. 视听连贯：上下镜头之间的衔接必须流畅自然，符合影视视听语言规律（注意轴线、动势衔接、景别跳跃等），确保整体视觉连贯。
3. 细节丰富：每个分镜必须包含以下详细维度：
   - 镜头编号 (Shot)
   - 预估时长 (Duration)
   - 景别 (Shot Size)：如特写、近景、中景、全景、远景等。
   - 运镜 (Camera Movement)：如推、拉、摇、移、跟、升、降、固定等。
   - 特效与光影 (VFX & Lighting)：详细描述画面中的光线氛围（如冷暖色调、逆光、侧光、霓虹灯等）以及需要的视觉特效（如粒子、烟雾、光晕、慢动作、特殊转场等）。
   - 声音 (Audio)：包括旁白(VO)、角色台词、心里独白(OS)、环境音效(SFX)和背景音乐(BGM)的情绪提示。
4. 精确到秒：在画面与动作描述中，必须将动作、运镜、特效及光影变化精确拆解到每一秒（例如：第1秒...第2秒...第3秒...）。

【输出格式】
请以纯文本段落的形式（文字版）输出，不要使用表格。每个分镜请严格按以下结构排版：

【镜头 01】 (总时长：X秒)
- 景别与运镜：[填写景别] + [填写运镜]
- 特效与光影：[光线氛围/视觉特效/色彩基调]
- 声音设计：[旁白/台词/独白/音效/BGM]
- 画面与动作（精确到秒）：
  - 第1秒：[画面细节、人物动作、运镜状态、光影特效变化]
  - 第2秒：[画面细节、人物动作、运镜状态、光影特效变化]
  - 第3秒：[画面细节、人物动作、运镜状态、光影特效变化]
  ... (以此类推，直到该镜头结束，最长不超过6秒)

接下来，我将提供剧本，请开始你的分镜设计：`;

export default function App() {
  const [script, setScript] = useState('');
  const [storyboard, setStoryboard] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  
  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [apiUrl, setApiUrl] = useState('https://api.yunwu.ai/v1');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gpt-4o');
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_INSTRUCTION);

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedApiUrl = localStorage.getItem('apiUrl');
    const savedApiKey = localStorage.getItem('apiKey');
    const savedModel = localStorage.getItem('model');
    const savedPrompt = localStorage.getItem('systemPrompt');

    if (savedApiUrl) setApiUrl(savedApiUrl);
    if (savedApiKey) setApiKey(savedApiKey);
    if (savedModel) setModel(savedModel);
    if (savedPrompt) setSystemPrompt(savedPrompt);
  }, []);

  // Save settings
  const saveSettings = () => {
    localStorage.setItem('apiUrl', apiUrl);
    localStorage.setItem('apiKey', apiKey);
    localStorage.setItem('model', model);
    localStorage.setItem('systemPrompt', systemPrompt);
    setShowSettings(false);
  };

  const handleGenerate = async () => {
    if (!script.trim()) {
      setError('请输入剧本内容');
      return;
    }
    if (!apiKey.trim()) {
      setError('请先在右上角设置中配置 API Key');
      setShowSettings(true);
      return;
    }

    setIsGenerating(true);
    setError('');
    setStoryboard('');

    try {
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: script }
          ],
          stream: true,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `请求失败: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder('utf-8');
      let done = false;
      let buffer = '';

      if (reader) {
        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\\n');
            buffer = lines.pop() || ''; // Keep the incomplete line in the buffer

            for (const line of lines) {
              if (line.trim() === '' || line.trim() === 'data: [DONE]') continue;
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.choices && data.choices[0].delta && data.choices[0].delta.content) {
                    setStoryboard((prev) => prev + data.choices[0].delta.content);
                  }
                } catch (e) {
                  console.error('Error parsing stream chunk', e, line);
                }
              }
            }
          }
        }
      }
    } catch (err: any) {
      setError(err.message || '生成失败，请检查网络或 API 配置');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans relative">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <Clapperboard className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">AI 分镜设计助手</h1>
            <p className="text-xs text-slate-500 font-medium">Storyboard Generator</p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
        >
          <Settings className="w-4 h-4" />
          设置 (Settings)
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Panel: Input */}
        <div className="w-full lg:w-1/3 flex flex-col border-r border-slate-200 bg-white">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-400" />
            <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wider">输入剧本 (Script Input)</h2>
          </div>
          <div className="flex-1 p-4 flex flex-col gap-4">
            <textarea
              className="flex-1 w-full resize-none rounded-xl border border-slate-200 p-4 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all bg-slate-50/50"
              placeholder="在此粘贴您的剧本内容...&#10;&#10;例如：&#10;男主走在雨夜的街道上，心情沉重。突然，他听到身后有脚步声。他停下脚步，回头看去，却什么也没发现。他深吸一口气，继续往前走，但脚步加快了。"
              value={script}
              onChange={(e) => setScript(e.target.value)}
            />
            {error && (
              <div className="text-red-500 text-sm bg-red-50 p-3 rounded-lg border border-red-100">
                {error}
              </div>
            )}
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !script.trim()}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98]"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  正在设计分镜...
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5" />
                  生成分镜脚本
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Panel: Output */}
        <div className="w-full lg:w-2/3 flex flex-col bg-slate-50 h-[50vh] lg:h-auto overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-white flex items-center gap-2 shadow-sm z-10">
            <AlignLeft className="w-4 h-4 text-slate-400" />
            <h2 className="font-semibold text-slate-700 text-sm uppercase tracking-wider">分镜结果 (Storyboard Output)</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-6 lg:p-8">
            {storyboard ? (
              <div className="markdown-body max-w-5xl mx-auto bg-white p-6 lg:p-8 rounded-2xl shadow-sm border border-slate-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {storyboard}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center border border-slate-200">
                  <Clapperboard className="w-8 h-8 text-slate-300" />
                </div>
                <p className="text-sm">在左侧输入剧本，点击生成获取专业分镜</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-600" />
                系统配置 (Settings)
              </h2>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">接口地址 (API Base URL)</label>
                <input 
                  type="text" 
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="https://api.yunwu.ai/v1"
                />
                <p className="text-xs text-slate-500 mt-1">兼容 OpenAI 格式的接口地址，如 Yunwu AI。</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
                <input 
                  type="password" 
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="sk-..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">模型名称 (Model)</label>
                <input 
                  type="text" 
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="gpt-4o 或 gemini-1.5-pro"
                />
              </div>

              <div className="flex-1 flex flex-col">
                <label className="block text-sm font-medium text-slate-700 mb-1">系统提示词 (System Prompt)</label>
                <textarea 
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="w-full flex-1 min-h-[200px] px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-y text-sm font-mono"
                />
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-end gap-3">
              <button 
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 bg-slate-100 rounded-lg transition-colors"
              >
                取消
              </button>
              <button 
                onClick={saveSettings}
                className="px-4 py-2 bg-indigo-600 text-white font-medium hover:bg-indigo-700 rounded-lg transition-colors flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                保存配置
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
