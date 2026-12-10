export type LanguageId =
  | 'en-US'
  | 'en-GB'
  | 'es-ES'
  | 'es-419'
  | 'pt-BR'
  | 'pt-PT'
  | 'zh-CN'
  | 'ja-JP'
  | 'fr-FR'
  | 'other';

export type OtherSubLanguageId = 'de-DE' | 'it-IT' | 'ko-KR' | 'ru-RU' | 'ar-SA';

export interface LanguageOption {
  id: LanguageId;
  label: string;
  nativeName: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'en-US', label: 'Inglês (EUA)', nativeName: 'English (US)' },
  { id: 'en-GB', label: 'Inglês', nativeName: 'English (UK)' },
  { id: 'es-ES', label: 'Espanhol', nativeName: 'Español (España)' },
  { id: 'es-419', label: 'Espanhol (América Latina)', nativeName: 'Español (Latinoamérica)' },
  { id: 'pt-BR', label: 'Português (Brasil)', nativeName: 'Português (Brasil)' },
  { id: 'pt-PT', label: 'Português', nativeName: 'Português (Portugal)' },
  { id: 'zh-CN', label: 'Chinês', nativeName: '中文 (简体)' },
  { id: 'ja-JP', label: 'Japonês', nativeName: '日本語' },
  { id: 'fr-FR', label: 'Francês', nativeName: 'Français' },
  { id: 'other', label: 'Outras Idioma', nativeName: 'Deutsch / Italiano / 한국어 / Русский / العربية' },
];

export const OTHER_SUBLANGUAGES: Array<{ id: OtherSubLanguageId; label: string }> = [
  { id: 'de-DE', label: 'Alemão (Deutsch)' },
  { id: 'it-IT', label: 'Italiano' },
  { id: 'ko-KR', label: 'Coreano (한국어)' },
  { id: 'ru-RU', label: 'Russo (Русский)' },
  { id: 'ar-SA', label: 'Árabe (العربية)' },
];

export interface LanguagePrefs {
  language: LanguageId;
  otherSubLanguage: OtherSubLanguageId;
}

const LANG_STORAGE_KEY = 'among_br_language_v1';

export function loadLanguagePrefs(): LanguagePrefs {
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LanguagePrefs>;
      const validMain = LANGUAGE_OPTIONS.some((o) => o.id === parsed.language);
      const validSub = OTHER_SUBLANGUAGES.some((o) => o.id === parsed.otherSubLanguage);
      return {
        language: validMain ? (parsed.language as LanguageId) : 'pt-BR',
        otherSubLanguage: validSub ? (parsed.otherSubLanguage as OtherSubLanguageId) : 'de-DE',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { language: 'pt-BR', otherSubLanguage: 'de-DE' };
}

export function saveLanguagePrefs(prefs: LanguagePrefs): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export interface UIStrings {
  languageButton: string;
  languageModalTitle: string;
  languageModalSubtitle: string;
  otherLanguageLabel: string;
  close: string;
  players: string;
  impostors: string;
  colorsCount: string;
  serverLabel: string;
  verifyAge: string;
  parentAccount: string;
  adultAccount: string;
  installApp: string;
  exportGame: string;
  chooseClubTitle: string;
  singlePlayer: string;
  multiPlayer: string;
  clubShirt: string;
  colorSuit: string;
  baseRole: string;
  specialRole: string;
  killAnim: string;
  random: string;
  crewmate: string;
  impostor: string;
  pressStartHint: string;
  ageModalTitle: string;
  noImageCheck: string;
  birthDateLabel: string;
  confirmEnter: string;
  saveAccount: string;
  cancel: string;
  createRoom: string;
  joinByCode: string;
  publicLabel: string;
  privateLabel: string;
  joinRoom: string;
  startMatch5s: string;
  closeRoom1h: string;
  leaveRoom: string;
  quickChatTitle: string;
  freeChatTitle: string;
  freeChatAdultOnly: string;
  skipVote: string;
  voteBtn: string;
  quickPhrases: string[];
  accuseSelected: string;
  defendSelected: string;
  pauseTitle: string;
  resume: string;
  restart: string;
  backToMenu: string;
  victory: string;
  defeat: string;
  crewWon: string;
  impostorsWon: string;
  playAgain: string;
}

const PT_BR: UIStrings = {
  languageButton: 'Idioma',
  languageModalTitle: 'Selecionar Idioma',
  languageModalSubtitle: 'Escolha o idioma exibido no Among Us Brasileirão',
  otherLanguageLabel: 'Idioma adicional (Outras Idioma)',
  close: 'Fechar',
  players: 'Jogadores',
  impostors: 'Impostores',
  colorsCount: '18 Cores',
  serverLabel: 'Servidor',
  verifyAge: 'Verificar Idade',
  parentAccount: 'Conta dos Pais',
  adultAccount: 'Conta Adulto',
  installApp: 'Instalar App',
  exportGame: 'Exportar (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: 'Escolha seu Clube e sua Cor',
  singlePlayer: 'Single-Player',
  multiPlayer: 'MultiPlayer',
  clubShirt: 'Camisa do Clube',
  colorSuit: 'Traje da Cor',
  baseRole: 'Papel Base',
  specialRole: 'Função Especial',
  killAnim: 'Animação de Kill',
  random: 'Aleatório',
  crewmate: 'Tripulante',
  impostor: 'Impostor',
  pressStartHint: 'Enter ou Espaço para iniciar',
  ageModalTitle: 'Verificação da Idade',
  noImageCheck: 'Sem verificação da imagem',
  birthDateLabel: 'Data de Nascimento (dd/mm/aaaa)',
  confirmEnter: 'Confirmar Idade e Entrar',
  saveAccount: 'Salvar Conta',
  cancel: 'Cancelar',
  createRoom: 'Criar Nova Sala',
  joinByCode: 'Entrar por Código',
  publicLabel: 'Pública',
  privateLabel: 'Privada',
  joinRoom: 'Entrar na Sala',
  startMatch5s: 'Iniciar Partida (5s)',
  closeRoom1h: 'Fechar Sala (1h)',
  leaveRoom: 'Sair da Sala',
  quickChatTitle: 'Chat Rápido (Toda Idade)',
  freeChatTitle: 'Chat Livre (18+)',
  freeChatAdultOnly: 'Chat Livre: somente 18+ anos',
  skipVote: 'Pular Voto',
  voteBtn: 'Votar',
  quickPhrases: [
    'Onde foi encontrado?',
    'Estava fazendo task!',
    'Vi alguém saindo do duto!',
    'Vamos pular o voto.',
    'Sou Tripulante inocente!',
  ],
  accuseSelected: 'Acusar clube',
  defendSelected: 'Defender clube',
  pauseTitle: 'Partida Pausada',
  resume: 'Continuar',
  restart: 'Reiniciar Partida',
  backToMenu: 'Sair para o Menu',
  victory: 'VITÓRIA',
  defeat: 'DERROTA',
  crewWon: 'Tripulantes Venceram!',
  impostorsWon: 'Impostores Venceram!',
  playAgain: 'Jogar Novamente',
};

const PT_PT: UIStrings = {
  ...PT_BR,
  languageModalTitle: 'Escolher Idioma',
  languageModalSubtitle: 'Selecione o idioma do Among Us Brasileirão',
  clubShirt: 'Camisola do Clube',
  colorSuit: 'Fato da Cor',
  pressStartHint: 'Enter ou Espaço para começar',
  joinByCode: 'Entrar com Código',
  quickPhrases: [
    'Onde foi encontrado?',
    'Estava a fazer tarefa!',
    'Vi alguém a sair da conduta!',
    'Vamos passar o voto.',
    'Sou Tripulante inocente!',
  ],
};

const EN_US: UIStrings = {
  languageButton: 'Language',
  languageModalTitle: 'Select Language',
  languageModalSubtitle: 'Choose the display language for Among Us Brasileirão',
  otherLanguageLabel: 'Additional language (Other Language)',
  close: 'Close',
  players: 'Players',
  impostors: 'Impostors',
  colorsCount: '18 Colors',
  serverLabel: 'Server',
  verifyAge: 'Verify Age',
  parentAccount: 'Parent Account',
  adultAccount: 'Adult Account',
  installApp: 'Install App',
  exportGame: 'Export (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: 'Pick Your Club & Color',
  singlePlayer: 'Single-Player',
  multiPlayer: 'MultiPlayer',
  clubShirt: 'Club Jersey',
  colorSuit: 'Color Suit',
  baseRole: 'Base Role',
  specialRole: 'Special Role',
  killAnim: 'Kill Animation',
  random: 'Random',
  crewmate: 'Crewmate',
  impostor: 'Impostor',
  pressStartHint: 'Press Enter or Space to start',
  ageModalTitle: 'Age Verification',
  noImageCheck: 'No image/ID verification',
  birthDateLabel: 'Birth Date (dd/mm/yyyy)',
  confirmEnter: 'Confirm Age & Enter',
  saveAccount: 'Save Account',
  cancel: 'Cancel',
  createRoom: 'Create New Room',
  joinByCode: 'Join by Code',
  publicLabel: 'Public',
  privateLabel: 'Private',
  joinRoom: 'Join Room',
  startMatch5s: 'Start Match (5s)',
  closeRoom1h: 'Close Room (1h)',
  leaveRoom: 'Leave Room',
  quickChatTitle: 'Quick Chat (All Ages)',
  freeChatTitle: 'Free Chat (18+)',
  freeChatAdultOnly: 'Free Chat: 18+ only',
  skipVote: 'Skip Vote',
  voteBtn: 'Vote',
  quickPhrases: [
    'Where was the body?',
    'I was doing a task!',
    'Saw someone vent!',
    'Let us skip vote.',
    'I am an innocent Crewmate!',
  ],
  accuseSelected: 'Accuse club',
  defendSelected: 'Vouch club',
  pauseTitle: 'Match Paused',
  resume: 'Resume',
  restart: 'Restart Match',
  backToMenu: 'Back to Menu',
  victory: 'VICTORY',
  defeat: 'DEFEAT',
  crewWon: 'Crewmates Win!',
  impostorsWon: 'Impostors Win!',
  playAgain: 'Play Again',
};

const EN_GB: UIStrings = {
  ...EN_US,
  chooseClubTitle: 'Choose Your Club & Colour',
  colorsCount: '18 Colours',
  colorSuit: 'Colour Suit',
  clubShirt: 'Club Kit',
};

const ES_ES: UIStrings = {
  languageButton: 'Idioma',
  languageModalTitle: 'Seleccionar Idioma',
  languageModalSubtitle: 'Elige el idioma de Among Us Brasileirão',
  otherLanguageLabel: 'Idioma adicional (Otros Idiomas)',
  close: 'Cerrar',
  players: 'Jugadores',
  impostors: 'Impostores',
  colorsCount: '18 Colores',
  serverLabel: 'Servidor',
  verifyAge: 'Verificar Edad',
  parentAccount: 'Cuenta Parental',
  adultAccount: 'Cuenta Adulto',
  installApp: 'Instalar App',
  exportGame: 'Exportar (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: 'Elige tu Club y Color',
  singlePlayer: 'Un Jugador',
  multiPlayer: 'Multijugador',
  clubShirt: 'Camiseta del Club',
  colorSuit: 'Traje de Color',
  baseRole: 'Rol Base',
  specialRole: 'Rol Especial',
  killAnim: 'Animación de Baja',
  random: 'Aleatorio',
  crewmate: 'Tripulante',
  impostor: 'Impostor',
  pressStartHint: 'Pulsa Enter o Espacio para empezar',
  ageModalTitle: 'Verificación de Edad',
  noImageCheck: 'Sin verificación de imagen',
  birthDateLabel: 'Fecha de Nacimiento (dd/mm/aaaa)',
  confirmEnter: 'Confirmar Edad y Entrar',
  saveAccount: 'Guardar Cuenta',
  cancel: 'Cancelar',
  createRoom: 'Crear Nueva Sala',
  joinByCode: 'Unirse con Código',
  publicLabel: 'Pública',
  privateLabel: 'Privada',
  joinRoom: 'Entrar a la Sala',
  startMatch5s: 'Iniciar Partida (5s)',
  closeRoom1h: 'Cerrar Sala (1h)',
  leaveRoom: 'Salir de la Sala',
  quickChatTitle: 'Chat Rápido (Toda Edad)',
  freeChatTitle: 'Chat Libre (18+)',
  freeChatAdultOnly: 'Chat Libre: solo 18+ años',
  skipVote: 'Saltar Voto',
  voteBtn: 'Votar',
  quickPhrases: [
    '¿Dónde estaba el cuerpo?',
    '¡Estaba haciendo tareas!',
    '¡Vi a alguien en la rejilla!',
    'Saltemos el voto.',
    '¡Soy Tripulante inocente!',
  ],
  accuseSelected: 'Acusar club',
  defendSelected: 'Defender club',
  pauseTitle: 'Partida Pausada',
  resume: 'Continuar',
  restart: 'Reiniciar Partida',
  backToMenu: 'Volver al Menú',
  victory: 'VICTORIA',
  defeat: 'DERROTA',
  crewWon: '¡Ganan los Tripulantes!',
  impostorsWon: '¡Ganan los Impostores!',
  playAgain: 'Jugar de Nuevo',
};

const ES_419: UIStrings = {
  ...ES_ES,
  clubShirt: 'Playa / Camisa del Club',
  pressStartHint: 'Presiona Enter o Espacio para iniciar',
  quickPhrases: [
    '¿Dónde encontraron el cuerpo?',
    '¡Estaba haciendo una tarea!',
    '¡Vi a alguien salir del ducto!',
    'Saltemos la votación.',
    '¡Soy Tripulante inocente!',
  ],
};

const ZH_CN: UIStrings = {
  languageButton: '语言',
  languageModalTitle: '选择语言',
  languageModalSubtitle: '选择 Among Us Brasileirão 的界面语言',
  otherLanguageLabel: '其他语言选项',
  close: '关闭',
  players: '玩家',
  impostors: '内鬼',
  colorsCount: '18种颜色',
  serverLabel: '服务器',
  verifyAge: '年龄验证',
  parentAccount: '家长监管账号',
  adultAccount: '成人账号',
  installApp: '安装应用',
  exportGame: '导出 (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: '选择俱乐部与颜色',
  singlePlayer: '单人模式',
  multiPlayer: '多人联机',
  clubShirt: '俱乐部球衣',
  colorSuit: '纯色宇航服',
  baseRole: '基础身份',
  specialRole: '特殊职业',
  killAnim: '击杀动画',
  random: '随机',
  crewmate: '船员',
  impostor: '内鬼',
  pressStartHint: '按 Enter 或 空格键 开始',
  ageModalTitle: '年龄验证',
  noImageCheck: '无需上传照片或证件',
  birthDateLabel: '出生日期 (dd/mm/aaaa)',
  confirmEnter: '确认年龄并进入',
  saveAccount: '保存账号',
  cancel: '取消',
  createRoom: '创建房间',
  joinByCode: '输入房间代码',
  publicLabel: '公开',
  privateLabel: '私密',
  joinRoom: '加入房间',
  startMatch5s: '开始游戏 (5秒)',
  closeRoom1h: '关闭房间 (1小时)',
  leaveRoom: '离开房间',
  quickChatTitle: '快捷聊天 (全年龄)',
  freeChatTitle: '自由聊天 (18+)',
  freeChatAdultOnly: '自由聊天仅限 18 岁以上',
  skipVote: '跳过投票',
  voteBtn: '投票',
  quickPhrases: [
    '尸体在哪里发现的？',
    '我刚才在做任务！',
    '我看到有人钻管道！',
    '大家先跳过投票吧。',
    '我是无辜的船员！',
  ],
  accuseSelected: '指认俱乐部',
  defendSelected: '担保俱乐部',
  pauseTitle: '游戏已暂停',
  resume: '继续游戏',
  restart: '重新开始',
  backToMenu: '返回主菜单',
  victory: '胜利',
  defeat: '失败',
  crewWon: '船员获胜！',
  impostorsWon: '内鬼获胜！',
  playAgain: '再来一局',
};

const JA_JP: UIStrings = {
  languageButton: '言語',
  languageModalTitle: '言語を選択',
  languageModalSubtitle: 'Among Us Brasileirão の表示言語を選択してください',
  otherLanguageLabel: 'その他の言語',
  close: '閉じる',
  players: 'プレイヤー',
  impostors: 'インポスター',
  colorsCount: '18色',
  serverLabel: 'サーバー',
  verifyAge: '年齢確認',
  parentAccount: '保護者管理アカウント',
  adultAccount: '大人アカウント',
  installApp: 'アプリをインストール',
  exportGame: 'エクスポート (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: 'クラブとカラーを選択',
  singlePlayer: 'シングルプレイ',
  multiPlayer: 'マルチプレイ',
  clubShirt: 'クラブユニフォーム',
  colorSuit: 'カラースーツ',
  baseRole: '基本ロール',
  specialRole: '特殊役職',
  killAnim: 'キル演出',
  random: 'ランダム',
  crewmate: 'クルーメイト',
  impostor: 'インポスター',
  pressStartHint: 'Enter または Space で開始',
  ageModalTitle: '年齢確認',
  noImageCheck: '画像・身分証の確認なし',
  birthDateLabel: '生年月日 (dd/mm/aaaa)',
  confirmEnter: '年齢を確認して入室',
  saveAccount: 'アカウント保存',
  cancel: 'キャンセル',
  createRoom: 'ルーム作成',
  joinByCode: 'コードで参加',
  publicLabel: '公開',
  privateLabel: '非公開',
  joinRoom: 'ルームに参加',
  startMatch5s: '試合開始 (5秒)',
  closeRoom1h: 'ルーム閉鎖 (1時間)',
  leaveRoom: '退出する',
  quickChatTitle: 'クイックチャット (全年齢)',
  freeChatTitle: 'フリーチャット (18+)',
  freeChatAdultOnly: 'フリーチャットは18歳以上限定',
  skipVote: 'スキップ',
  voteBtn: '投票',
  quickPhrases: [
    'どこで発見されましたか？',
    'タスクをしていました！',
    'ベントから出たのを見ました！',
    '今回はスキップしましょう。',
    '私は無実のクルーです！',
  ],
  accuseSelected: 'クラブを疑う',
  defendSelected: 'クラブを庇う',
  pauseTitle: '一時停止',
  resume: '再開する',
  restart: 'やり直す',
  backToMenu: 'メニューへ戻る',
  victory: '勝利',
  defeat: '敗北',
  crewWon: 'クルーの勝利！',
  impostorsWon: 'インポスターの勝利！',
  playAgain: 'もう一度プレイ',
};

const FR_FR: UIStrings = {
  languageButton: 'Langue',
  languageModalTitle: 'Choisir la langue',
  languageModalSubtitle: 'Sélectionnez la langue d’Among Us Brasileirão',
  otherLanguageLabel: 'Autre langue supplémentaire',
  close: 'Fermer',
  players: 'Joueurs',
  impostors: 'Imposteurs',
  colorsCount: '18 Couleurs',
  serverLabel: 'Serveur',
  verifyAge: 'Vérifier l’âge',
  parentAccount: 'Compte Parental',
  adultAccount: 'Compte Adulte',
  installApp: 'Installer l’app',
  exportGame: 'Exporter (.APK / .EXE / .DMG / .IPA / .ZIP)',
  chooseClubTitle: 'Choisissez votre Club et Couleur',
  singlePlayer: 'Solo',
  multiPlayer: 'Multijoueur',
  clubShirt: 'Maillot du Club',
  colorSuit: 'Combinaison Couleur',
  baseRole: 'Rôle de Base',
  specialRole: 'Rôle Spécial',
  killAnim: 'Animation d’élimination',
  random: 'Aléatoire',
  crewmate: 'Équipier',
  impostor: 'Imposteur',
  pressStartHint: 'Entrée ou Espace pour démarrer',
  ageModalTitle: 'Vérification de l’âge',
  noImageCheck: 'Sans vérification d’image',
  birthDateLabel: 'Date de naissance (dd/mm/aaaa)',
  confirmEnter: 'Confirmer et Entrer',
  saveAccount: 'Enregistrer',
  cancel: 'Annuler',
  createRoom: 'Créer un Salon',
  joinByCode: 'Rejoindre par Code',
  publicLabel: 'Public',
  privateLabel: 'Privé',
  joinRoom: 'Rejoindre',
  startMatch5s: 'Lancer la Partie (5s)',
  closeRoom1h: 'Fermer Salon (1h)',
  leaveRoom: 'Quitter le Salon',
  quickChatTitle: 'Chat Rapide (Tout Âge)',
  freeChatTitle: 'Chat Libre (18+)',
  freeChatAdultOnly: 'Chat Libre réservé aux 18+',
  skipVote: 'Passer le vote',
  voteBtn: 'Voter',
  quickPhrases: [
    'Où était le corps ?',
    'Je faisais une tâche !',
    'J’ai vu quelqu’un dans un conduit !',
    'Passons le vote.',
    'Je suis un Équipier innocent !',
  ],
  accuseSelected: 'Accuser le club',
  defendSelected: 'Défendre le club',
  pauseTitle: 'Partie en Pause',
  resume: 'Reprendre',
  restart: 'Recommencer',
  backToMenu: 'Menu Principal',
  victory: 'VICTOIRE',
  defeat: 'DÉFAITE',
  crewWon: 'Victoire de l’Équipage !',
  impostorsWon: 'Victoire des Imposteurs !',
  playAgain: 'Rejouer',
};

const OTHER_MAP: Record<OtherSubLanguageId, UIStrings> = {
  'de-DE': {
    ...EN_US,
    languageButton: 'Sprache',
    languageModalTitle: 'Sprache wählen',
    close: 'Schließen',
    players: 'Spieler',
    impostors: 'Verräter',
    serverLabel: 'Server',
    verifyAge: 'Alter prüfen',
    parentAccount: 'Elternkonto',
    adultAccount: 'Erwachsenenkonto',
    singlePlayer: 'Einzelspieler',
    multiPlayer: 'Mehrspieler',
    quickChatTitle: 'Schnellchat (Alle Alter)',
    freeChatTitle: 'Freier Chat (18+)',
    skipVote: 'Überspringen',
    voteBtn: 'Abstimmen',
    pauseTitle: 'Spiel pausiert',
    resume: 'Fortsetzen',
    playAgain: 'Nochmal spielen',
  },
  'it-IT': {
    ...EN_US,
    languageButton: 'Lingua',
    languageModalTitle: 'Seleziona Lingua',
    close: 'Chiudi',
    players: 'Giocatori',
    impostors: 'Impostori',
    serverLabel: 'Server',
    verifyAge: 'Verifica Età',
    parentAccount: 'Account Genitori',
    adultAccount: 'Account Adulti',
    singlePlayer: 'Giocatore Singolo',
    multiPlayer: 'Multigiocatore',
    quickChatTitle: 'Chat Rapida (Tutte le età)',
    freeChatTitle: 'Chat Libera (18+)',
    skipVote: 'Salta Voto',
    voteBtn: 'Vota',
    pauseTitle: 'Partita in Pausa',
    resume: 'Riprendi',
    playAgain: 'Gioca ancora',
  },
  'ko-KR': {
    ...EN_US,
    languageButton: '언어',
    languageModalTitle: '언어 선택',
    close: '닫기',
    players: '플레이어',
    impostors: '임포스터',
    serverLabel: '서버',
    verifyAge: '연령 확인',
    parentAccount: '보호자 계정',
    adultAccount: '성인 계정',
    singlePlayer: '싱글 플레이',
    multiPlayer: '멀티 플레이',
    quickChatTitle: '빠른 채팅 (전체 연령)',
    freeChatTitle: '자유 채팅 (18+)',
    skipVote: '투표 건너뛰기',
    voteBtn: '투표',
    pauseTitle: '일시 정지',
    resume: '계속하기',
    playAgain: '다시 플레이',
  },
  'ru-RU': {
    ...EN_US,
    languageButton: 'Язык',
    languageModalTitle: 'Выбор языка',
    close: 'Закрыть',
    players: 'Игроки',
    impostors: 'Предатели',
    serverLabel: 'Сервер',
    verifyAge: 'Проверка возраста',
    parentAccount: 'Родительский аккаунт',
    adultAccount: 'Взрослый аккаунт',
    singlePlayer: 'Одиночная игра',
    multiPlayer: 'Мультиплеер',
    quickChatTitle: 'Быстрый чат (Все возрасты)',
    freeChatTitle: 'Свободный чат (18+)',
    skipVote: 'Пропустить',
    voteBtn: 'Голосовать',
    pauseTitle: 'Пауза',
    resume: 'Продолжить',
    playAgain: 'Играть снова',
  },
  'ar-SA': {
    ...EN_US,
    languageButton: 'اللغة',
    languageModalTitle: 'اختر اللغة',
    close: 'إغلاق',
    players: 'اللاعبون',
    impostors: 'المحتالون',
    serverLabel: 'الخادم',
    verifyAge: 'التحقق من العمر',
    parentAccount: 'حساب الوالدين',
    adultAccount: 'حساب البالغين',
    singlePlayer: 'لعب فردي',
    multiPlayer: 'لعب جماعي',
    quickChatTitle: 'دردشة سريعة (كل الأعمار)',
    freeChatTitle: 'دردشة حرة (18+)',
    skipVote: 'تخطي التصويت',
    voteBtn: 'تصويت',
    pauseTitle: 'إيقاف مؤقت',
    resume: 'استمرار',
    playAgain: 'العب مجددًا',
  },
};

export function getTranslations(prefs: LanguagePrefs): UIStrings {
  switch (prefs.language) {
    case 'pt-BR':
      return PT_BR;
    case 'pt-PT':
      return PT_PT;
    case 'en-US':
      return EN_US;
    case 'en-GB':
      return EN_GB;
    case 'es-ES':
      return ES_ES;
    case 'es-419':
      return ES_419;
    case 'zh-CN':
      return ZH_CN;
    case 'ja-JP':
      return JA_JP;
    case 'fr-FR':
      return FR_FR;
    case 'other':
      return OTHER_MAP[prefs.otherSubLanguage] || OTHER_MAP['de-DE'];
  }
}

export function getActiveLanguageLabel(prefs: LanguagePrefs): string {
  if (prefs.language === 'other') {
    const sub = OTHER_SUBLANGUAGES.find((o) => o.id === prefs.otherSubLanguage);
    return sub ? `Outras Idioma · ${sub.label}` : 'Outras Idioma';
  }
  return LANGUAGE_OPTIONS.find((o) => o.id === prefs.language)?.label || 'Português (Brasil)';
}
