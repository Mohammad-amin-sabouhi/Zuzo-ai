import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { generateImage, streamChat, testConnection, fetchModels } from './api';
import { loadChats, loadProjects, saveChats, saveProjects } from './db';
import { DEFAULT_SETTINGS, applySettings, loadSettings, resolveTheme, saveSettings } from './settings';
import { attachmentsToContext } from './files';
import { ensureNotificationPermission, sendNotification } from './notify';
import { buildSystemPrompt } from './prompts';
import { PLUGINS, buildTools, runTool } from './tools';
import type {
  AccentKey,
  ApiContentPart,
  ApiMessage,
  Attachment,
  Chat,
  Message,
  ModelRef,
  Project,
  Provider,
  Settings,
  ThemeMode,
  UsageEntry,
} from './types';
import { estimateTokens, previewText, safeJsonParse, truncate, uid } from './utils';

const PROVIDERS_KEY = 'zuzo.providers.v1';
const USAGE_KEY = 'zuzo.usage.v1';

export interface Toast {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

interface StoreValue {
  ready: boolean;
  chats: Chat[];
  projects: Project[];
  providers: Provider[];
  usage: UsageEntry[];
  settings: Settings;
  busyChatId: string | null;
  toasts: Toast[];
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentKey) => void;
  addProvider: (input: Omit<Provider, 'id' | 'createdAt'>) => Provider;
  updateProvider: (id: string, patch: Partial<Provider>) => void;
  removeProvider: (id: string) => void;
  checkProvider: (id: string) => Promise<{ ok: boolean; message: string }>;
  discoverModels: (id: string) => Promise<string[]>;
  createChat: (init?: { projectId?: string; modelRef?: ModelRef | null; title?: string }) => Chat;
  renameChat: (id: string, title: string) => void;
  togglePinChat: (id: string) => void;
  deleteChat: (id: string) => void;
  clearAllChats: () => void;
  setChatModel: (id: string, modelRef: ModelRef) => void;
  sendMessage: (chatId: string, input: { text: string; attachments?: Attachment[]; modelRef?: ModelRef | null }) => Promise<void>;
  regenerate: (chatId: string) => Promise<void>;
  stopStreaming: () => void;
  addProject: (input: { name: string; description?: string; instructions?: string; files?: Attachment[]; color?: string }) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  recordUsage: (entry: Omit<UsageEntry, 'id' | 'at'>) => void;
  clearUsage: () => void;
  runImageGeneration: (input: { providerId: string; model: string; prompt: string; size: string }) => Promise<string>;
  enabledPlugins: string[];
}

const StoreContext = createContext<StoreValue | null>(null);

const FALLBACK_TITLES = new Set(['گفتگوی جدید', '']);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [providers, setProviders] = useState<Provider[]>(() =>
    safeJsonParse<Provider[]>(localStorage.getItem(PROVIDERS_KEY), []),
  );
  const [usage, setUsage] = useState<UsageEntry[]>(() =>
    safeJsonParse<UsageEntry[]>(localStorage.getItem(USAGE_KEY), []),
  );
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [busyChatId, setBusyChatId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pluginState = usePlugins();

  const chatsRef = useRef(chats);
  const projectsRef = useRef(projects);
  const providersRef = useRef(providers);
  const settingsRef = useRef(settings);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  chatsRef.current = chats;
  projectsRef.current = projects;
  providersRef.current = providers;
  settingsRef.current = settings;

  /* ------------------------------ bootstrap ------------------------------ */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [storedChats, storedProjects] = await Promise.all([
        loadChats<Chat[]>([]),
        loadProjects<Project[]>([]),
      ]);
      if (cancelled) return;
      setChats(Array.isArray(storedChats) ? storedChats : []);
      setProjects(Array.isArray(storedProjects) ? storedProjects : []);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void saveChats(chats), 300);
    return () => clearTimeout(timer);
  }, [chats, ready]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void saveProjects(projects), 300);
    return () => clearTimeout(timer);
  }, [projects, ready]);

  useEffect(() => {
    try {
      localStorage.setItem(PROVIDERS_KEY, JSON.stringify(providers));
    } catch {
      /* ignore quota */
    }
  }, [providers]);

  useEffect(() => {
    try {
      localStorage.setItem(USAGE_KEY, JSON.stringify(usage.slice(-3000)));
    } catch {
      /* ignore quota */
    }
  }, [usage]);

  useEffect(() => {
    applySettings(settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (settings.theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applySettings(settingsRef.current);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [settings.theme]);

  /* -------------------------------- toasts ------------------------------- */
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, kind: Toast['kind'] = 'info') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
    },
    [],
  );

  /* ------------------------------- settings ------------------------------ */
  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => ({
      ...prev,
      ...patch,
      notifications: { ...prev.notifications, ...(patch.notifications || {}) },
    }));
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => setSettings({ theme }),
    [setSettings],
  );

  const setAccent = useCallback((accent: AccentKey) => setSettings({ accent }), [setSettings]);

  /* ------------------------------- providers ----------------------------- */
  const addProvider = useCallback((input: Omit<Provider, 'id' | 'createdAt'>) => {
    const provider: Provider = { ...input, id: uid('prov'), createdAt: Date.now() };
    setProviders((prev) => [...prev, provider]);
    return provider;
  }, []);

  const updateProvider = useCallback((id: string, patch: Partial<Provider>) => {
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const removeProvider = useCallback((id: string) => {
    setProviders((prev) => prev.filter((p) => p.id !== id));
    setChats((prev) =>
      prev.map((c) => (c.providerId === id ? { ...c, providerId: null, model: null } : c)),
    );
  }, []);

  const checkProvider = useCallback(
    async (id: string) => {
      const provider = providersRef.current.find((p) => p.id === id);
      if (!provider) return { ok: false, message: 'پروایدر پیدا نشد' };
      const result = await testConnection(provider);
      return { ok: result.ok, message: result.message };
    },
    [],
  );

  const discoverModels = useCallback(async (id: string) => {
    const provider = providersRef.current.find((p) => p.id === id);
    if (!provider) return [];
    return await fetchModels(provider);
  }, []);

  /* --------------------------------- chats ------------------------------- */
  const createChat = useCallback(
    (init?: { projectId?: string; modelRef?: ModelRef | null; title?: string }) => {
      const modelRef = init?.modelRef ?? settingsRef.current.defaultModel ?? null;
      const chat: Chat = {
        id: uid('chat'),
        title: init?.title || 'گفتگوی جدید',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
        projectId: init?.projectId,
        providerId: modelRef?.providerId ?? null,
        model: modelRef?.model ?? null,
      };
      chatsRef.current = [chat, ...chatsRef.current];
      setChats((prev) => [chat, ...prev]);
      return chat;
    },
    [],
  );

  const patchChat = useCallback((id: string, updater: (chat: Chat) => Chat) => {
    setChats((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));
  }, []);

  const renameChat = useCallback(
    (id: string, title: string) => {
      patchChat(id, (c) => ({ ...c, title: title.trim() || c.title, updatedAt: Date.now() }));
    },
    [patchChat],
  );

  const togglePinChat = useCallback(
    (id: string) => {
      patchChat(id, (c) => ({ ...c, pinned: !c.pinned }));
    },
    [patchChat],
  );

  const deleteChat = useCallback((id: string) => {
    setChats((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAllChats = useCallback(() => {
    setChats([]);
  }, []);

  const setChatModel = useCallback(
    (id: string, modelRef: ModelRef) => {
      patchChat(id, (c) => ({ ...c, providerId: modelRef.providerId, model: modelRef.model }));
      setSettings({ defaultModel: modelRef });
    },
    [patchChat, setSettings],
  );

  const patchMessage = useCallback(
    (chatId: string, messageId: string, updater: (m: Message) => Message) => {
      patchChat(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === messageId ? updater(m) : m)),
      }));
    },
    [patchChat],
  );

  const recordUsage = useCallback((entry: Omit<UsageEntry, 'id' | 'at'>) => {
    setUsage((prev) => [...prev, { ...entry, id: uid('use'), at: Date.now() }].slice(-3000));
  }, []);

  const clearUsage = useCallback(() => setUsage([]), []);

  /* -------------------------------- projects ----------------------------- */
  const addProject = useCallback(
    (input: { name: string; description?: string; instructions?: string; files?: Attachment[]; color?: string }) => {
      const project: Project = {
        id: uid('prj'),
        name: input.name.trim() || 'پروژه بدون نام',
        description: input.description || '',
        instructions: input.instructions || '',
        files: input.files || [],
        color: input.color || '#c96442',
        createdAt: Date.now(),
      };
      setProjects((prev) => [project, ...prev]);
      return project;
    },
    [],
  );

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setChats((prev) => prev.map((c) => (c.projectId === id ? { ...c, projectId: undefined } : c)));
  }, []);

  const enabledPlugins = useMemo(
    () =>
      PLUGINS.filter((plugin) =>
        plugin.id === 'calculator' ? pluginState[plugin.id] !== false : Boolean(pluginState[plugin.id]),
      ).map((plugin) => plugin.id),
    [pluginState],
  );

  /* ------------------------------- streaming ----------------------------- */
  const buildApiMessages = useCallback(
    (history: Message[]): ApiMessage[] => {
      const sliced = history.slice(-26);
      const out: ApiMessage[] = [];
      let totalChars = 0;
      const lastUserId = [...sliced].reverse().find((m) => m.role === 'user')?.id;
      for (const msg of sliced) {
        if (msg.role === 'assistant') {
          const content = (msg.content || '').trim();
          if (!content) continue;
          totalChars += content.length;
          out.push({ role: 'assistant', content });
          continue;
        }
        if (msg.role !== 'user') continue;
        const attachments = msg.attachments || [];
        const textParts: string[] = [];
        if (msg.content.trim()) textParts.push(msg.content.trim());
        const context = attachmentsToContext(attachments);
        if (context) textParts.push(context);
        const images = attachments.filter((a) => a.kind === 'image' && a.dataUrl);
        if (images.length && msg.id === lastUserId) {
          const parts: ApiContentPart[] = [];
          const joined = textParts.join('\n\n');
          if (joined) parts.push({ type: 'text', text: joined });
          for (const img of images.slice(0, 6)) {
            if (img.dataUrl) parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
          }
          out.push({ role: 'user', content: parts });
        } else {
          if (images.length) {
            textParts.push(`(${images.length} تصویر پیوست شده بود)`);
          }
          const joined = textParts.join('\n\n');
          if (!joined) continue;
          out.push({ role: 'user', content: joined });
        }
        totalChars += textParts.join('').length;
      }
      if (totalChars > 120_000) {
        return out.slice(-8);
      }
      return out;
    },
    [],
  );

  const execute = useCallback(
    async (chatId: string, provider: Provider, modelRef: ModelRef, history: Message[], assistantId: string) => {
      const controller = new AbortController();
      abortRef.current = controller;
      busyRef.current = true;
      setBusyChatId(chatId);

      const chat = chatsRef.current.find((c) => c.id === chatId);
      const project = chat?.projectId
        ? projectsRef.current.find((p) => p.id === chat.projectId)
        : undefined;
      const pluginNames = PLUGINS.filter((p) => enabledPlugins.includes(p.id)).map((p) => p.name);
      const systemPrompt = buildSystemPrompt({
        chat: chat || { id: chatId } as Chat,
        project,
        settings: settingsRef.current,
        pluginNames,
      });
      const tools = buildTools(enabledPlugins);
      let apiMessages: ApiMessage[] = [
        { role: 'system', content: systemPrompt },
        ...buildApiMessages(history),
      ];

      let finalText = '';
      let usageIn = 0;
      let usageOut = 0;

      try {
        for (let round = 0; round < 4; round += 1) {
          let roundText = '';
          let calls: { id: string; name: string; args: string }[] = [];
          for await (const event of streamChat({
            provider,
            model: modelRef.model,
            messages: apiMessages,
            signal: controller.signal,
            tools,
          })) {
            if (event.type === 'text') {
              roundText += event.value;
              patchMessage(chatId, assistantId, (m) => ({
                ...m,
                content: m.content + event.value,
              }));
            } else if (event.type === 'usage') {
              if (event.input) usageIn = event.input;
              if (event.output) usageOut = event.output;
            } else if (event.type === 'tool_calls') {
              calls = event.value;
            }
          }
          finalText += roundText;
          if (!calls.length) break;

          apiMessages = [
            ...apiMessages,
            {
              role: 'assistant',
              content: roundText || '',
              tool_calls: calls.map((c) => ({
                id: c.id,
                type: 'function' as const,
                function: { name: c.name, arguments: c.args },
              })),
            },
          ];

          for (const call of calls) {
            const meta = PLUGINS.find((p) => call.name === p.id || call.name.includes(p.id));
            patchMessage(chatId, assistantId, (m) => ({
              ...m,
              toolEvents: [...(m.toolEvents || []), { name: meta?.name || call.name, summary: 'در حال اجرا…', ok: true }],
            }));
            const result = await runTool(call);
            apiMessages = [
              ...apiMessages,
              { role: 'tool', tool_call_id: call.id, name: call.name, content: result.content },
            ];
            patchMessage(chatId, assistantId, (m) => ({
              ...m,
              toolEvents: [
                ...(m.toolEvents || []).slice(0, -1),
                { name: meta?.name || call.name, summary: result.summary, ok: result.ok },
              ],
            }));
          }
        }

        const outputEstimate = usageOut || estimateTokens(finalText);
        const inputEstimate =
          usageIn ||
          apiMessages.reduce((sum, m) => {
            const content = typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
            return sum + estimateTokens(content);
          }, 0);

        patchMessage(chatId, assistantId, (m) => ({
          ...m,
          streaming: false,
          inputTokens: inputEstimate,
          outputTokens: outputEstimate,
          content: m.content.trim() ? m.content : 'پاسخی دریافت نشد.',
        }));
        recordUsage({
          providerId: provider.id,
          providerName: provider.name,
          model: modelRef.model,
          input: inputEstimate,
          output: outputEstimate,
          kind: 'chat',
        });
        if (settingsRef.current.notifications.onComplete) {
          void sendNotification('Zuzo — پاسخ آماده شد', previewText(finalText || 'پاسخ شما آماده است'), settingsRef.current.notifications);
        }
      } catch (err) {
        const aborted = controller.signal.aborted;
        const message = err instanceof Error ? err.message : String(err);
        if (aborted) {
          patchMessage(chatId, assistantId, (m) => ({
            ...m,
            streaming: false,
            content: m.content.trim() ? m.content : 'متوقف شد.',
          }));
        } else {
          patchMessage(chatId, assistantId, (m) => ({
            ...m,
            streaming: false,
            error: true,
            content: m.content.trim() ? `${m.content}\n\n— ${message}` : message,
          }));
          if (settingsRef.current.notifications.onError) {
            void sendNotification('Zuzo — خطا', message, settingsRef.current.notifications);
          }
          toast(message, 'error');
        }
      } finally {
        abortRef.current = null;
        busyRef.current = false;
        setBusyChatId(null);
      }
    },
    [buildApiMessages, enabledPlugins, patchMessage, recordUsage, toast],
  );

  const sendMessage = useCallback(
    async (chatId: string, input: { text: string; attachments?: Attachment[]; modelRef?: ModelRef | null }) => {
      if (busyRef.current) {
        toast('یک پاسخ در حال دریافت است. ابتدا آن را متوقف کنید', 'info');
        return;
      }
      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat) return;
      const text = input.text.trim();
      const attachments = input.attachments || [];
      if (!text && !attachments.length) return;
      if (!text && attachments.every((a) => a.kind === 'other')) {
        toast('این فایل قابل خواندن نیست؛ متن یا تصویر بفرستید', 'error');
        return;
      }

      const chosen: ModelRef | null =
        input.modelRef ||
        (chat.providerId && chat.model ? { providerId: chat.providerId, model: chat.model } : null) ||
        settingsRef.current.defaultModel ||
        null;
      const provider = chosen ? providersRef.current.find((p) => p.id === chosen.providerId) : null;

      if (!chosen || !provider) {
        toast('ابتدا یک پروایدر و مدل انتخاب یا اضافه کنید', 'error');
        return;
      }

      const userMessage: Message = {
        id: uid('msg'),
        role: 'user',
        content: text,
        attachments: attachments.length ? attachments : undefined,
        createdAt: Date.now(),
      };
      const assistantId = uid('msg');
      const assistantMessage: Message = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        providerId: provider.id,
        providerName: provider.name,
        model: chosen.model,
        streaming: true,
      };

      const history = [...chat.messages, userMessage];
      patchChat(chatId, (c) => ({
        ...c,
        title: FALLBACK_TITLES.has(c.title) ? truncate(text || attachments[0]?.name || 'گفتگوی جدید', 44) : c.title,
        providerId: provider.id,
        model: chosen.model,
        updatedAt: Date.now(),
        messages: [...c.messages, userMessage, assistantMessage],
      }));

      /* Never block the reply on the permission prompt. */
      void ensureNotificationPermission(settingsRef.current.notifications);
      await execute(chatId, provider, chosen, history, assistantId);
    },
    [execute, patchChat, toast],
  );

  const regenerate = useCallback(
    async (chatId: string) => {
      if (busyRef.current) return;
      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat) return;
      let lastAssistant = -1;
      for (let i = chat.messages.length - 1; i >= 0; i -= 1) {
        if (chat.messages[i].role === 'assistant') {
          lastAssistant = i;
          break;
        }
      }
      if (lastAssistant < 0) return;
      const history = chat.messages.slice(0, lastAssistant);
      if (!history.length) return;
      const chosen: ModelRef | null =
        chat.providerId && chat.model
          ? { providerId: chat.providerId, model: chat.model }
          : settingsRef.current.defaultModel || null;
      const provider = chosen ? providersRef.current.find((p) => p.id === chosen.providerId) : null;
      if (!chosen || !provider) {
        toast('مدل یا پروایدر در دسترس نیست', 'error');
        return;
      }
      const assistantId = uid('msg');
      const placeholder: Message = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        providerId: provider.id,
        providerName: provider.name,
        model: chosen.model,
        streaming: true,
      };
      patchChat(chatId, (c) => ({
        ...c,
        messages: [...history, placeholder],
        updatedAt: Date.now(),
      }));
      await execute(chatId, provider, chosen, history, assistantId);
    },
    [execute, patchChat, toast],
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const runImageGeneration = useCallback(
    async (input: { providerId: string; model: string; prompt: string; size: string }) => {
      const provider = providersRef.current.find((p) => p.id === input.providerId);
      if (!provider) throw new Error('پروایدر تصویر پیدا نشد');
      const results = await generateImage({
        provider,
        model: input.model,
        prompt: input.prompt,
        size: input.size,
      });
      const first = results[0];
      const url = first?.dataUrl || first?.url;
      if (!url) throw new Error('تصویری برنگشت');
      recordUsage({
        providerId: provider.id,
        providerName: provider.name,
        model: input.model,
        input: estimateTokens(input.prompt),
        output: 0,
        kind: 'image',
      });
      return url;
    },
    [recordUsage],
  );

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      chats,
      projects,
      providers,
      usage,
      settings,
      busyChatId,
      toasts,
      toast,
      dismissToast,
      setSettings,
      setTheme,
      setAccent,
      addProvider,
      updateProvider,
      removeProvider,
      checkProvider,
      discoverModels,
      createChat,
      renameChat,
      togglePinChat,
      deleteChat,
      clearAllChats,
      setChatModel,
      sendMessage,
      regenerate,
      stopStreaming,
      addProject,
      updateProject,
      deleteProject,
      recordUsage,
      clearUsage,
      runImageGeneration,
      enabledPlugins,
    }),
    [
      ready, chats, projects, providers, usage, settings, busyChatId, toasts, toast, dismissToast,
      setSettings, setTheme, setAccent, addProvider, updateProvider, removeProvider, checkProvider,
      discoverModels, createChat, renameChat, togglePinChat, deleteChat, clearAllChats, setChatModel,
      sendMessage, regenerate, stopStreaming, addProject, updateProject, deleteProject, recordUsage,
      clearUsage, runImageGeneration, enabledPlugins,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export { DEFAULT_SETTINGS, resolveTheme };

/* Plugin toggles live in a tiny external store so plugin screens can update
 * them without threading another context through the tree. */
let pluginEnabledSnapshot: Record<string, boolean> = safeJsonParse<Record<string, boolean>>(
  localStorage.getItem('zuzo.plugins.v1'),
  {},
);
let pluginsVersion = 0;
const pluginListeners = new Set<() => void>();

export function readPluginEnabled(id: string, fallback = false): boolean {
  return pluginEnabledSnapshot[id] ?? fallback;
}

export function setPluginEnabled(id: string, enabled: boolean) {
  pluginEnabledSnapshot = { ...pluginEnabledSnapshot, [id]: enabled };
  pluginsVersion += 1;
  try {
    localStorage.setItem('zuzo.plugins.v1', JSON.stringify(pluginEnabledSnapshot));
  } catch {
    /* ignore */
  }
  pluginListeners.forEach((fn) => fn());
}

export function usePlugins(): Record<string, boolean> {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((v) => v + 1);
    pluginListeners.add(fn);
    return () => {
      pluginListeners.delete(fn);
    };
  }, []);
  return pluginEnabledSnapshot;
}
