// The games of the teacher. The files in "games" are his own, unchanged. Here stands only what the
// hand has to know about each of them:
//   take: words that are carried        drop: where they may be put      chosen: a word that was tapped
//   not: buttons for the teacher only   editor: his own pages            edit: buttons that open them   back: the one that closes them
//   line: a line is drawn, no word is lifted   stack: words are pressed, and may be laid on each other
//   signs: what appears on the screen after a right or a wrong answer, or at the end   says: the teacher's buttons for it
//   whole (a sign): a word or a sentence is complete now, and the child reads it aloud   reads: where its text stands
//   label: the part of a pressed card that holds its word   start: the button that closes what is open at the beginning
//   mute: the game has a machine voice of its own   quiet: the pupil needs time to think, nobody calls
//   hide: parts that would make the game too tall for one screen          pace: how fast words fall
//   kind: the group in the list
export const KINDS = { place: "Put the words in place", find: "Find and catch", ask: "Answer questions" };
export const GAMES = [
  {
    id: "drag-match", kind: "place", name: "Drag & Match", what: "Put each word under its picture",
    take: ".word-tile", drop: ".answer-drop:not(.correct)", chosen: ".word-tile.selected",
    not: "#fullscreenBtn, #teacherBtn, #resetSlideBtn, #resetAllBtn", editor: "#editorView", edit: ["#teacherBtn"], back: "#backBtn",
    signs: { good: ".answer-drop.correct", bad: ".answer-drop.wrong", won: "#celebration.show" },
    hide: ".hero, .toolbar, .status, .instruction, .footer, .bank-panel .panel-top, .main-panel > .panel-top",
    css: ".shell{padding-top:8px!important;padding-bottom:4px!important}.word-tile{font-size:26px!important;padding:16px 28px!important}.word-bank{gap:22px!important}.picture img{height:146px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it under its picture, then open your fingers.",
  },
  {
    id: "gap-quest", kind: "place", name: "Gap Quest", what: "Put each word into its gap",
    take: ".word-bank .tile:not(.used)", drop: ".gap[data-gap]:not(.correct):not(.filled)", chosen: ".tile.selected",
    not: "#openEditor, #shuffleWords, #clearAnswers", editor: "#editorScreen", edit: ["#openEditor"], back: "#cancelEditor",
    signs: { good: ".gap.correct", bad: ".gap.wrong", won: "#finish" },
    hide: ".header, .instructions, .helper, .footer, #openEditor",
    css: ".word-bank{gap:16px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it to its gap, then open your fingers.",
  },
  {
    id: "word-sort", kind: "place", name: "Word Sort", what: "Put each word into its topic",
    take: ".word-tile", drop: ".category-card", chosen: ".word-tile.selected",
    not: "#navGame, #navEdit, #navSound, #navFullscreen, #restartBtn, #editAgainBtn, [data-action]", editor: "#editorScreen", edit: ["#navEdit"], back: "#navGame",
    signs: { good: ".word-tile.correct-flash", bad: ".word-tile.wrong", won: ".celebration-backdrop" }, mute: true,
    hide: ".site-header, .game-note, .help-banner, .section-heading",
    css: ".word-bank{gap:18px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it to its topic, then open your fingers.",
  },
  {
    id: "picture-match", kind: "place", name: "Picture Match", what: "Draw a line from picture to word",
    take: ".pictureCard:not(.matched)", drop: ".wordCard:not(.matched)", chosen: ".pictureCard.selected",
    not: "#editBtn, #resetBtn, #fullBtn", editor: "#teacherView", edit: ["#editBtn"], back: "#closeEditorBtn",
    signs: { good: ".pictureCard.matched", bad: ".badLine", won: "#success" },
    hide: ".top, .bottomFoot",
    line: true, how: "Close your fingers on a picture.", carry: "Pull the line to its word, then open your fingers.",
  },
  {
    id: "word-crush", kind: "find", name: "Word Crush", what: "Find the words that are the same",
    take: ".candy", drop: ".candy", stack: true,
    not: "#editBtn, #newBtn, #soundBtn, #fullBtn", editor: "#editorView", edit: ["#editBtn"], back: "#backBtn",
    signs: { good: ".candy.crush", bad: ".candy.wrong", won: "#finished.show" },
    hide: ".hero, .footer, .topic, .stats, .message, #editBtn, #fullBtn, .panel-head",
    how: "Close your fingers on a word. Then find the same word again.", carry: "Lay it on the same word, or open your fingers and take the next one.",
  },
  {
    id: "word-rain", kind: "find", name: "Word Rain", what: "Catch the falling words",
    not: "#soundBtn, #homeBtn, #editBtn, #pauseBtn, #fullscreenBtn, #restartBtn", editor: "#editorScreen", edit: ["#homeBtn", "#editBtn"], back: "#backHomeBtn", pace: 0.6,
    signs: { good: ".flash:not(.no)", bad: ".flash.no", won: "#modalBackdrop:has(.btn-yellow)" },
    hide: ".topbar, #fullscreenBtn",
    how: "Close your fingers on a falling word to catch it.",
  },
  {
    id: "question-quest", kind: "ask", name: "Question Quest", what: "Choose a number, answer its question",
    not: "#editButton, #fullScreenButton, #resetBoardButton", editor: "#editorView", edit: ["#editButton"], back: "#cancelEditing",
    signs: { pick: ".tile.used", won: "#completeMsg.show" }, quiet: true,
    hide: ".mast, .footer, .helpBanner, #editButton, #fullScreenButton",
    how: "Close your fingers on a number to choose it.",
  },
  {
    id: "card-quest-mystery", kind: "ask", name: "Card Quest: Mystery Bonus", what: "Cards, teams and surprises",
    not: "#navPlay, #navEdit, #soundBtn, #shuffleBtn, #undoBtn, #resetBtn, #finishEditBtn", editor: "#editScreen", edit: ["#navEdit"], back: "#navPlay",
    signs: { pick: "#questionOverlay", won: "#finishOverlay" }, says: { good: "#correctBtn", bad: "#incorrectBtn" }, quiet: true,
    hide: "body > header, body > footer, main > footer, .help, .welcome, .footer",
    how: "Close your fingers on a card to choose it.",
  },
  {
    id: "card-quest", kind: "ask", name: "Card Quest", what: "Cards, teams and questions",
    not: "#navPlay, #navEdit, #soundBtn, #shuffleBtn, #undoBtn, #resetBtn, #finishEditBtn", editor: "#editScreen", edit: ["#navEdit"], back: "#navPlay",
    signs: { pick: "#questionOverlay", won: "#finishOverlay" }, says: { good: "#correctBtn", bad: "#incorrectBtn" }, quiet: true,
    hide: "body > header, body > footer, main > footer, .help, .welcome, .footer",
    how: "Close your fingers on a card to choose it.",
  },
  {
    id: "sentence-builder", kind: "place", name: "Sentence Builder", what: "Put the words in the right order",
    take: ".word-tile:not(.drag-ghost)", drop: ".drop-slot:not(.filled), .category-zone", chosen: ".word-tile.selected",
    not: "[data-nav], [data-action=editCurrent], [data-action=answer], #soundTop, #screenTop", editor: ".studio-layout, .library-toolbar", edit: ["[data-nav=studio]"], back: "[data-nav=play]",
    signs: { good: ".correct-pop", bad: ".wrong-flash", whole: ".complete-overlay" }, reads: ".sentence-slots > *, .fill-sentence > *",
    hide: ".sidebar, .topbar, .play-hero, .stats-row, .page-head > div:first-child, [data-action=editCurrent], .game-top, .game-instruction, .tip-inline",
    css: ".app-shell{display:block!important}.content{padding:12px 24px!important}.page-head{justify-content:center!important;margin-bottom:12px!important}.select{max-width:none!important;padding:14px 22px!important;font-size:20px!important}.game-card{min-height:0!important;padding:22px 30px!important}.game-title{margin-top:0!important;text-align:center}.progress-track{margin:14px 0 18px!important}.word-bank{gap:20px!important}.word-tile{font-size:25px!important;padding:16px 26px!important}.drop-slot{font-size:24px!important;min-width:124px!important;min-height:72px!important}.sentence-slots,.fill-sentence{gap:14px!important}.sentence-static{font-size:27px!important}.category-zone{min-height:170px!important}.category-zone strong{font-size:21px!important}.category-chip{font-size:17px!important}.game-buttons .btn{font-size:17px!important;padding:14px 22px!important}",
    how: "Close your fingers on a word to take it.", carry: "Carry it to its place, then open your fingers.",
  },
  {
    id: "word-builder", kind: "place", name: "Word Builder", what: "Build the word of the picture",
    take: ".tile:not(.used)", drop: ".slot:not(.is-space):not(.done)", chosen: ".tile.selected",
    not: "#toggleTeacher, #editAfterFinish", editor: "#teacherPanel", edit: ["#toggleTeacher"], back: "#closeTeacher", start: "#closeTeacher",
    signs: { bad: ".slot.wrong", whole: "#nextBtn", won: "#finish.show" }, reads: "#picMessage",
    hide: ".mast, .topic-strip, .instruction, .footer, .stats, .ribbon, #editAfterFinish",
    css: ".wrap{max-width:1400px!important}.game-grid{grid-template-columns:.6fr 1.4fr!important}.picture-stage{margin-top:0!important;text-align:center}.levelRow{justify-content:center;margin:6px 0 14px!important}.tiles{gap:18px!important}.tile{width:80px!important;height:80px!important;font-size:42px!important}.slot{width:74px!important;height:78px!important;font-size:40px!important}.slot.is-space{width:21px!important}.drag-float{width:80px!important;height:80px!important;font-size:42px!important}",
    how: "Close your fingers on a letter to take it.", carry: "Carry it to its box, then open your fingers.",
  },
  {
    id: "memory-match", kind: "find", name: "Memory Match", what: "Find two cards that belong together",
    not: "#editGameBtn, #newRoundBtn, #fullScreenBtn", editor: "#editorView", edit: ["#editGameBtn"], back: "#backToGameBtn", label: ".front-text",
    signs: { good: ".memory-card.matched", bad: ".memory-card.wrong", won: "#finished.show" }, quiet: true,
    hide: ".hero, .toolbar, .stats, .message, .footer, .panel-head",
    css: ".shell{padding:10px 20px!important}.panel{padding:16px!important}.board.many{grid-template-columns:repeat(8,minmax(0,1fr))!important}",
    how: "Close your fingers on a card to turn it.",
  },
  {
    id: "million", kind: "ask", name: "Who Will Win the Million?", what: "Answer every question to reach the million",
    not: "#homeGlobal, #fullscreenBtn, #soundBtn, #openEditorBtn, #editFromHome, #resetFromHome", editor: "#editorView", edit: ["#openEditorBtn"], back: "#cancelEditorBtn",
    signs: { good: "#feedback.visible.good", bad: "#feedback.visible.bad", won: "#winView.active" }, quiet: true,
    hide: ".hero, .topActions, .helpText, .foot, #editFromHome, #resetFromHome",
    css: ".wrap{padding:6px 0!important}.answers{gap:22px!important}",
    how: "Close your fingers on an answer to choose it.",
  },
];
