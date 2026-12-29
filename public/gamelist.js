// The nine games of the teacher. The files in "games" are his own, unchanged. Here stands only what the
// hand has to know about each of them:
//   take: words that are carried        drop: where they may be put      chosen: a word that was tapped
//   not: buttons for the teacher only   editor: his own pages            edit: buttons that open them   back: the one that closes them
//   line: a line is drawn, no word is lifted   stack: words are pressed, and may be laid on each other
//   hide: parts that would make the game too tall for one screen          pace: how fast words fall
export const GAMES = [
  {
    id: "drag-match", name: "Drag & Match", what: "Put each word under its picture",
    take: ".word-tile", drop: ".answer-drop:not(.correct)", chosen: ".word-tile.selected",
    not: "#fullscreenBtn, #teacherBtn, #resetSlideBtn, #resetAllBtn", editor: "#editorView", edit: ["#teacherBtn"], back: "#backBtn",
    hide: ".hero, .toolbar, .status, .instruction, .footer, .bank-panel .panel-top, .main-panel > .panel-top",
    css: ".shell{padding-top:8px!important;padding-bottom:4px!important}.word-tile{font-size:26px!important;padding:16px 28px!important}.word-bank{gap:22px!important}.picture img{height:146px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it under its picture, then open your fingers.",
  },
  {
    id: "gap-quest", name: "Gap Quest", what: "Put each word into its gap",
    take: ".word-bank .tile:not(.used)", drop: ".gap[data-gap]:not(.correct):not(.filled)", chosen: ".tile.selected",
    not: "#openEditor, #shuffleWords, #clearAnswers", editor: "#editorScreen", edit: ["#openEditor"], back: "#cancelEditor",
    hide: ".header, .instructions, .helper, .footer, #openEditor",
    css: ".word-bank{gap:16px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it to its gap, then open your fingers.",
  },
  {
    id: "word-sort", name: "Word Sort", what: "Put each word into its topic",
    take: ".word-tile", drop: ".category-card", chosen: ".word-tile.selected",
    not: "#navGame, #navEdit, #navSound, #navFullscreen, #restartBtn, #editAgainBtn, [data-action]", editor: "#editorScreen", edit: ["#navEdit"], back: "#navGame",
    hide: ".site-header, .game-note, .help-banner, .section-heading",
    css: ".word-bank{gap:18px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it to its topic, then open your fingers.",
  },
  {
    id: "picture-match", name: "Picture Match", what: "Draw a line from picture to word",
    take: ".pictureCard:not(.matched)", drop: ".wordCard:not(.matched)", chosen: ".pictureCard.selected",
    not: "#editBtn, #resetBtn, #fullBtn, .wordCard", editor: "#teacherView", edit: ["#editBtn"], back: "#closeEditorBtn",
    hide: ".top, .bottomFoot",
    line: true, how: "Close your fingers on a picture.", carry: "Pull the line to its word, then open your fingers.",
  },
  {
    id: "word-crush", name: "Word Crush", what: "Find the words that are the same",
    take: ".candy", drop: ".candy", stack: true,
    not: "#editBtn, #newBtn, #soundBtn, #fullBtn", editor: "#editorView", edit: ["#editBtn"], back: "#backBtn",
    hide: ".hero, .footer, .topic, .stats, .message, #editBtn, #fullBtn, .panel-head",
    how: "Close your fingers on a word. Then find the same word again.", carry: "Lay it on the same word, or open your fingers and take the next one.",
  },
  {
    id: "word-rain", name: "Word Rain", what: "Catch the falling words",
    not: "#soundBtn, #homeBtn, #editBtn, #pauseBtn, #fullscreenBtn, #restartBtn", editor: "#editorScreen", edit: ["#homeBtn", "#editBtn"], back: "#backHomeBtn", pace: 0.6,
    hide: ".topbar, #fullscreenBtn",
    how: "Close your fingers on a falling word to catch it.",
  },
  {
    id: "question-quest", name: "Question Quest", what: "Choose a number, answer its question",
    not: "#editButton, #fullScreenButton, #resetBoardButton", editor: "#editorView", edit: ["#editButton"], back: "#cancelEditing",
    hide: ".mast, .footer, .helpBanner, #editButton, #fullScreenButton",
    how: "Close your fingers on a number to choose it.",
  },
  {
    id: "card-quest-mystery", name: "Card Quest: Mystery Bonus", what: "Cards, teams and surprises",
    not: "#navPlay, #navEdit, #soundBtn, #shuffleBtn, #undoBtn, #resetBtn, #finishEditBtn", editor: "#editScreen", edit: ["#navEdit"], back: "#navPlay",
    hide: "body > header, body > footer, main > footer, .help, .welcome, .footer",
    how: "Close your fingers on a card to choose it.",
  },
  {
    id: "card-quest", name: "Card Quest", what: "Cards, teams and questions",
    not: "#navPlay, #navEdit, #soundBtn, #shuffleBtn, #undoBtn, #resetBtn, #finishEditBtn", editor: "#editScreen", edit: ["#navEdit"], back: "#navPlay",
    hide: "body > header, body > footer, main > footer, .help, .welcome, .footer",
    how: "Close your fingers on a card to choose it.",
  },
];
