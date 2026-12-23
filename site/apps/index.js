// Registry of all 11 apps & 7 playable games for Utkarsh XP
export const APPS = [
  { id: 'about', label: 'About Me', icon: 'about', group: 'app', desk: true },
  { id: 'resume', label: 'Resume', icon: 'resume', group: 'app', desk: true },
  { id: 'projects', label: 'My Projects', icon: 'projects', group: 'app', desk: true },
  { id: 'browser', label: 'Explorer', icon: 'browser', group: 'app', desk: true },
  { id: 'media', label: 'My Pictures', icon: 'media', group: 'app', desk: true },
  { id: 'contact', label: 'Mail', icon: 'contact', group: 'app', desk: true },
  { id: 'music', label: 'Media Player', icon: 'music', group: 'app', desk: true },
  { id: 'notepad', label: 'Notepad', icon: 'notepad', group: 'app', desk: true },
  { id: 'paint', label: 'Paint', icon: 'paint', group: 'app', desk: true },
  { id: 'guestbook', label: 'Guestbook', icon: 'guestbook', group: 'app', desk: true },
  { id: 'recycle', label: 'Recycle Bin', icon: 'recycle', group: 'app', desk: true },
  // 7 Original Games
  { id: 'mines', label: 'Mines', icon: 'mines', group: 'game', desk: true },
  { id: 'solitaire', label: 'Solitaire', icon: 'solitaire', group: 'game', desk: false },
  { id: 'pinball', label: 'Pinball', icon: 'pinball', group: 'game', desk: false },
  { id: 'snake', label: 'Grass Snake', icon: 'snake', group: 'game', desk: false },
  { id: 'inbox', label: 'Inbox Zero', icon: 'inbox', group: 'game', desk: false },
  { id: 'reversi', label: 'Reversi', icon: 'reversi', group: 'game', desk: false },
  { id: 'typer', label: 'Headline Rush', icon: 'typer', group: 'game', desk: false },
];

export const APP_IDS = APPS.map((a) => a.id);
