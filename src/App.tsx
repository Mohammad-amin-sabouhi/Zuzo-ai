import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Toaster } from './components/Toaster';
import { Logo } from './components/Logo';
import { ChatScreen } from './screens/ChatScreen';
import { ImagesScreen } from './screens/ImagesScreen';
import { VideoScreen } from './screens/VideoScreen';
import { CodeScreen } from './screens/CodeScreen';
import { PluginsScreen } from './screens/PluginsScreen';
import { ProjectsScreen, ProjectScreen } from './screens/ProjectsScreen';
import { SettingsScreen, type SettingsTab } from './screens/SettingsScreen';
import { useStore } from './lib/store';
import type { Screen } from './lib/types';

export default function App() {
  const { ready, chats, createChat } = useStore();
  const [screen, setScreen] = useState<Screen>('chat');
  const [chatId, setChatId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('root');

  /* Android hardware back: close the drawer, step back inside the app, and
   * only leave the app from the chat home screen. */
  useEffect(() => {
    let dispose: (() => void) | undefined;
    (async () => {
      try {
        const { App: CapacitorApp } = await import('@capacitor/app');
        const handle = await CapacitorApp.addListener('backButton', () => {
          if (drawer) {
            setDrawer(false);
            return;
          }
          if (screen === 'settings' && settingsTab !== 'root') {
            setSettingsTab('root');
            return;
          }
          if (screen === 'project') {
            setScreen('projects');
            setProjectId(null);
            return;
          }
          if (screen !== 'chat') {
            setScreen('chat');
            return;
          }
          if (chatId) {
            setChatId(null);
            return;
          }
          void CapacitorApp.exitApp();
        });
        dispose = () => void handle.remove();
      } catch {
        /* browser: default behaviour is fine */
      }
    })();
    return () => dispose?.();
  }, [drawer, screen, settingsTab, chatId]);

  /* Drop a stale chat id if that chat was deleted. */
  useEffect(() => {
    if (chatId && ready && !chats.some((c) => c.id === chatId)) setChatId(null);
  }, [chats, chatId, ready]);

  const openChat = useCallback((id: string) => {
    setChatId(id);
    setProjectId(null);
    setScreen('chat');
    setDrawer(false);
  }, []);

  const newChat = useCallback(() => {
    setChatId(null);
    setProjectId(null);
    setScreen('chat');
    setDrawer(false);
  }, []);

  const openProject = useCallback((id: string) => {
    setProjectId(id);
    setScreen('project');
    setDrawer(false);
  }, []);

  const openSettings = useCallback((tab: SettingsTab = 'root') => {
    setSettingsTab(tab);
    setScreen('settings');
    setDrawer(false);
  }, []);

  const newChatInProject = useCallback(
    (id: string) => {
      const chat = createChat({ projectId: id });
      setChatId(chat.id);
      setProjectId(null);
      setScreen('chat');
    },
    [createChat],
  );

  if (!ready) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-bg">
        <div className="animate-pulse">
          <Logo size={58} />
        </div>
        <p className="text-[0.8rem] font-medium text-muted">Zuzo</p>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-bg text-ink">
      <Sidebar
        open={drawer}
        onClose={() => setDrawer(false)}
        screen={screen}
        activeChatId={chatId}
        activeProjectId={projectId}
        onNewChat={newChat}
        onOpenChat={openChat}
        onOpenProject={openProject}
        onNavigate={(next) => {
          if (next === 'chat') newChat();
          else setScreen(next);
          setDrawer(false);
        }}
        onOpenSettings={() => openSettings('root')}
      />

      <main className="flex min-h-0 flex-1 flex-col">
        {screen === 'chat' ? (
          <ChatScreen
            chatId={chatId}
            onOpenSidebar={() => setDrawer(true)}
            onNewChat={newChat}
            onOpenSettings={(tab) => openSettings((tab as SettingsTab) || 'root')}
            onChatCreated={setChatId}
            onNavigate={(next) => setScreen(next)}
          />
        ) : null}

        {screen === 'images' ? (
          <ImagesScreen onOpenSidebar={() => setDrawer(true)} onOpenSettings={(tab) => openSettings((tab as SettingsTab) || 'root')} />
        ) : null}

        {screen === 'video' ? (
          <VideoScreen onOpenSidebar={() => setDrawer(true)} onOpenSettings={(tab) => openSettings((tab as SettingsTab) || 'root')} />
        ) : null}

        {screen === 'code' ? (
          <CodeScreen onOpenSidebar={() => setDrawer(true)} onOpenSettings={(tab) => openSettings((tab as SettingsTab) || 'root')} />
        ) : null}

        {screen === 'plugins' ? <PluginsScreen onOpenSidebar={() => setDrawer(true)} /> : null}

        {screen === 'projects' ? (
          <ProjectsScreen onOpenSidebar={() => setDrawer(true)} onOpenProject={openProject} />
        ) : null}

        {screen === 'project' && projectId ? (
          <ProjectScreen
            projectId={projectId}
            onBack={() => setScreen('projects')}
            onOpenChat={openChat}
            onNewChat={() => newChatInProject(projectId)}
            onOpenSidebar={() => setDrawer(true)}
          />
        ) : null}

        {screen === 'settings' ? (
          <SettingsScreen
            tab={settingsTab}
            onTab={setSettingsTab}
            onBack={() => setScreen('chat')}
          />
        ) : null}
      </main>

      <Toaster />
    </div>
  );
}
