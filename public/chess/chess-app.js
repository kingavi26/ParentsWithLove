{
const L = {
 en:{name:'English',title:'Family chess',tag:'Play chess, learn, and enjoy it with your family',sub:'Play the computer for free, at your level. No account needed.',setup:'Game',level:'Level',color:'Play as',white:'White',black:'Black',new:'New game',undo:'Undo',hint:'Hint',view3d:'3D view',viewFlat:'Flat view',coach:'Learning coach',movesT:'Moves',free:'Runs in your browser: no AI, no cost, no data sent.',yours:'Your move',thinking:'The computer is thinking…',check:'Check!',mateW:'Checkmate. You won! Well played.',mateL:'Checkmate. The computer won this time. Want to look at where the game changed?',draw:'Draw. Nice fighting game!',lv:['1 · First steps','2 · Beginner','3 · Learning','4 · Getting better','5 · Club kid','6 · Steady','7 · Strong','8 · Expert','9 · Master','10 · Full strength'],
  tips:['Before you move, ask: what is my opponent threatening?','Ask your child: "What do you think will happen if you move there?"','Control the middle of the board with pawns and knights early.','Bring out knights and bishops before moving the queen a lot.','Castle early to keep your king safe.','Praise the thinking, not just the win: "You looked at the whole board first. That helped."','After a loss, look together: "Where did the game change? What could we try next time?"','Ask your child to teach you one move or idea. Teaching it back helps it stick.','Short, happy games often beat one long, tiring game.','Mistakes are how we learn. Try again with the Undo button.']},
 fa:{name:'فارسی',title:'شطرنج خانوادگی',tag:'شطرنج بازی کنید، یاد بگیرید و با خانواده لذت ببرید',sub:'رایگان در سطح خودتان با کامپیوتر بازی کنید. نیازی به حساب نیست.',setup:'بازی',level:'سطح',color:'بازی با',white:'سفید',black:'سیاه',new:'بازی تازه',undo:'برگرداندن',hint:'راهنمایی',view3d:'نمای سه‌بعدی',viewFlat:'نمای تخت',coach:'مربی یادگیری',movesT:'حرکت‌ها',free:'در مرورگر شما اجرا می‌شود: بدون هوش مصنوعی، بدون هزینه، بدون ارسال داده.',yours:'نوبت شماست',thinking:'کامپیوتر در حال فکر کردن است…',check:'کیش!',mateW:'کیش و مات. بردید! آفرین.',mateL:'کیش و مات. این بار کامپیوتر برد. ببینیم بازی از کجا عوض شد؟',draw:'مساوی. بازی خوبی بود!',lv:['۱ · قدم‌های اول','۲ · مبتدی','۳ · در حال یادگیری','۴ · بهتر شدن','۵ · بازیکن باشگاه','۶ · پایدار','۷ · قوی','۸ · متخصص','۹ · استاد','۱۰ · تمام قدرت'],
  tips:['پیش از حرکت بپرسید: حریفم چه تهدیدی دارد؟','از کودک بپرسید: «فکر می‌کنی اگر آنجا بروی چه می‌شود؟»','از همان اول با پیاده‌ها و اسب‌ها مرکز صفحه را بگیرید.','پیش از حرکت‌های زیاد با وزیر، اسب‌ها و فیل‌ها را بیرون بیاورید.','زود قلعه بروید تا شاه در امان باشد.','فکر کردن را تحسین کنید، نه فقط بردن: «اول همهٔ صفحه را نگاه کردی. کمک کرد.»','بعد از باخت با هم نگاه کنید: «بازی از کجا عوض شد؟ دفعهٔ بعد چه امتحان کنیم؟»','از کودک بخواهید یک حرکت یا ایده را به شما یاد بدهد. یاد دادن، یادگیری را ماندگار می‌کند.','بازی‌های کوتاه و شاد اغلب بهتر از یک بازی طولانی و خسته‌کننده است.','اشتباه یعنی یادگیری. با دکمهٔ برگرداندن دوباره امتحان کنید.']},
 es:{name:'Español',title:'Ajedrez en familia',tag:'Juega al ajedrez, aprende y disfruta en familia',sub:'Juega gratis contra la computadora, a tu nivel. Sin cuenta.',setup:'Partida',level:'Nivel',color:'Jugar con',white:'Blancas',black:'Negras',new:'Nueva partida',undo:'Deshacer',hint:'Pista',view3d:'Vista 3D',viewFlat:'Vista plana',coach:'Entrenador',movesT:'Jugadas',free:'Funciona en tu navegador: sin IA, sin coste, sin enviar datos.',yours:'Tu turno',thinking:'La computadora está pensando…',check:'¡Jaque!',mateW:'¡Jaque mate! ¡Ganaste! Bien jugado.',mateL:'Jaque mate. Esta vez ganó la computadora. ¿Vemos dónde cambió la partida?',draw:'Tablas. ¡Buena partida!',lv:['1 · Primeros pasos','2 · Principiante','3 · Aprendiendo','4 · Mejorando','5 · De club','6 · Constante','7 · Fuerte','8 · Experto','9 · Maestro','10 · Máxima fuerza'],
  tips:['Antes de mover, pregúntate: ¿qué amenaza mi rival?','Pregunta a tu hijo: "¿Qué crees que pasará si mueves ahí?"','Controla el centro pronto con peones y caballos.','Saca caballos y alfiles antes de mover mucho la dama.','Enroca pronto para proteger al rey.','Elogia el pensamiento, no solo la victoria: "Miraste todo el tablero primero. Eso ayudó."','Tras perder, miren juntos: "¿Dónde cambió la partida? ¿Qué probamos la próxima vez?"','Pide a tu hijo que te enseñe una jugada o idea. Enseñarla ayuda a recordarla.','Partidas cortas y alegres suelen ser mejores que una larga y cansada.','Los errores son para aprender. Prueba otra vez con Deshacer.']},
 ar:{name:'العربية',title:'شطرنج العائلة',tag:'العب الشطرنج وتعلّم واستمتع مع عائلتك',sub:'العب ضد الكمبيوتر مجانًا وبمستواك. دون حساب.',setup:'اللعبة',level:'المستوى',color:'العب بـ',white:'الأبيض',black:'الأسود',new:'لعبة جديدة',undo:'تراجع',hint:'تلميح',view3d:'عرض ثلاثي الأبعاد',viewFlat:'عرض مسطّح',coach:'مدرّب التعلّم',movesT:'النقلات',free:'يعمل في متصفحك: بلا ذكاء اصطناعي وبلا تكلفة وبلا إرسال بيانات.',yours:'دورك',thinking:'الكمبيوتر يفكّر…',check:'كش!',mateW:'كش مات. فزت! أحسنت.',mateL:'كش مات. فاز الكمبيوتر هذه المرة. هل نرى أين تغيّرت اللعبة؟',draw:'تعادل. لعبة جميلة!',lv:['١ · الخطوات الأولى','٢ · مبتدئ','٣ · يتعلّم','٤ · يتحسّن','٥ · لاعب نادٍ','٦ · ثابت','٧ · قوي','٨ · خبير','٩ · أستاذ','١٠ · بكامل القوة'],
  tips:['قبل أن تتحرك اسأل: ماذا يهدد خصمي؟','اسأل طفلك: «ماذا تظن سيحدث إن تحركت هناك؟»','سيطر على وسط الرقعة مبكرًا بالبيادق والأحصنة.','أخرج الأحصنة والفيلة قبل تحريك الوزير كثيرًا.','بيّت مبكرًا لتحمي الملك.','امدح التفكير لا الفوز فقط: «نظرت إلى الرقعة كلها أولًا. ذلك ساعد.»','بعد الخسارة انظرا معًا: «أين تغيّرت اللعبة؟ ماذا نجرّب المرة القادمة؟»','اطلب من طفلك أن يعلّمك نقلة أو فكرة. التعليم يثبّت التعلّم.','الألعاب القصيرة المرحة غالبًا أفضل من لعبة طويلة متعبة.','الأخطاء طريق التعلّم. جرّب مجددًا بزر التراجع.']},
 fr:{name:'Français',title:'Échecs en famille',tag:'Jouez aux échecs, apprenez et amusez-vous en famille',sub:"Jouez gratuitement contre l'ordinateur, à votre niveau. Sans compte.",setup:'Partie',level:'Niveau',color:'Jouer les',white:'Blancs',black:'Noirs',new:'Nouvelle partie',undo:'Annuler',hint:'Indice',view3d:'Vue 3D',viewFlat:'Vue à plat',coach:'Coach',movesT:'Coups',free:'Fonctionne dans votre navigateur : sans IA, gratuit, aucune donnée envoyée.',yours:'À vous de jouer',thinking:"L'ordinateur réfléchit…",check:'Échec !',mateW:'Échec et mat. Vous avez gagné ! Bien joué.',mateL:"Échec et mat. L'ordinateur a gagné cette fois. On regarde où la partie a basculé ?",draw:'Nulle. Belle partie !',lv:['1 · Premiers pas','2 · Débutant','3 · En progrès','4 · Ça avance','5 · Niveau club','6 · Régulier','7 · Fort','8 · Expert','9 · Maître','10 · Pleine puissance'],
  tips:["Avant de jouer, demandez-vous : que menace l'adversaire ?",'Demandez à votre enfant : « Que va-t-il se passer si tu joues là ? »','Contrôlez le centre tôt avec les pions et les cavaliers.','Sortez cavaliers et fous avant de trop jouer la dame.','Roquez tôt pour protéger le roi.','Félicitez la réflexion, pas seulement la victoire : « Tu as regardé tout l’échiquier d’abord. Ça a aidé. »','Après une défaite, regardez ensemble : « Où la partie a-t-elle basculé ? Qu’essaie-t-on la prochaine fois ? »','Demandez à votre enfant de vous apprendre un coup ou une idée. Expliquer aide à retenir.','Des parties courtes et joyeuses valent souvent mieux qu’une longue et fatigante.','Les erreurs font apprendre. Réessayez avec Annuler.']},
 pt:{name:'Português',title:'Xadrez em família',tag:'Jogue xadrez, aprenda e divirta-se em família',sub:'Jogue grátis contra o computador, no seu nível. Sem conta.',setup:'Partida',level:'Nível',color:'Jogar com',white:'Brancas',black:'Pretas',new:'Nova partida',undo:'Desfazer',hint:'Dica',view3d:'Vista 3D',viewFlat:'Vista plana',coach:'Treinador',movesT:'Lances',free:'Funciona no seu navegador: sem IA, sem custo, sem enviar dados.',yours:'Sua vez',thinking:'O computador está pensando…',check:'Xeque!',mateW:'Xeque-mate. Você venceu! Muito bem.',mateL:'Xeque-mate. O computador venceu desta vez. Vamos ver onde a partida mudou?',draw:'Empate. Bela partida!',lv:['1 · Primeiros passos','2 · Iniciante','3 · Aprendendo','4 · Melhorando','5 · De clube','6 · Firme','7 · Forte','8 · Especialista','9 · Mestre','10 · Força total'],
  tips:['Antes de mover, pergunte: o que meu adversário ameaça?','Pergunte ao seu filho: "O que você acha que acontece se mover ali?"','Controle o centro cedo com peões e cavalos.','Desenvolva cavalos e bispos antes de mexer muito a dama.','Faça o roque cedo para proteger o rei.','Elogie o raciocínio, não só a vitória: "Você olhou o tabuleiro todo primeiro. Isso ajudou."','Depois de perder, olhem juntos: "Onde a partida mudou? O que tentamos da próxima vez?"','Peça ao seu filho para ensinar um lance ou ideia. Ensinar ajuda a fixar.','Partidas curtas e alegres costumam ser melhores que uma longa e cansativa.','Erros fazem parte do aprendizado. Tente de novo com Desfazer.']},
 zh:{name:'中文',title:'家庭国际象棋',tag:'下棋、学习，与家人一起享受',sub:'免费与电脑对弈，难度随你选。无需账户。',setup:'对局',level:'难度',color:'执',white:'白棋',black:'黑棋',new:'新对局',undo:'悔棋',hint:'提示',view3d:'3D 视角',viewFlat:'平面视角',coach:'学习教练',movesT:'着法',free:'在你的浏览器中运行：不用 AI、不花钱、不发送数据。',yours:'轮到你了',thinking:'电脑正在思考…',check:'将军！',mateW:'将死！你赢了，下得好。',mateL:'将死。这次电脑赢了。一起看看局面是从哪里改变的？',draw:'和棋。很精彩的一局！',lv:['1 · 第一步','2 · 初学','3 · 学习中','4 · 进步中','5 · 俱乐部','6 · 稳定','7 · 强','8 · 专家','9 · 大师','10 · 全力'],
  tips:['走棋前先问：对手在威胁什么？','问问孩子："你觉得走那里会发生什么？"','开局用兵和马控制中心。','先出马和象，不要过早频繁动后。','尽早王车易位，保护国王。','表扬思考，而不只是胜利："你先看了整个棋盘，这很有帮助。"','输棋后一起看："局面从哪里改变了？下次试试什么？"','请孩子教你一步棋或一个想法。教别人能记得更牢。','短而开心的对局常常胜过一盘又长又累的棋。','犯错是学习的一部分。用悔棋再试一次。']},
 hi:{name:'हिन्दी',title:'परिवार शतरंज',tag:'शतरंज खेलें, सीखें और परिवार के साथ आनंद लें',sub:'अपने स्तर पर कंप्यूटर से मुफ़्त खेलें। कोई खाता नहीं चाहिए।',setup:'खेल',level:'स्तर',color:'खेलें',white:'सफ़ेद',black:'काला',new:'नया खेल',undo:'वापस लें',hint:'संकेत',view3d:'3D दृश्य',viewFlat:'सपाट दृश्य',coach:'सीखने वाला कोच',movesT:'चालें',free:'आपके ब्राउज़र में चलता है: न AI, न ख़र्च, न डेटा भेजा जाता है।',yours:'आपकी चाल',thinking:'कंप्यूटर सोच रहा है…',check:'शह!',mateW:'शह और मात। आप जीते! बहुत बढ़िया।',mateL:'शह और मात। इस बार कंप्यूटर जीता। देखें खेल कहाँ बदला?',draw:'बराबरी। अच्छा मुक़ाबला!',lv:['1 · पहले क़दम','2 · शुरुआती','3 · सीख रहे','4 · बेहतर हो रहे','5 · क्लब स्तर','6 · स्थिर','7 · मज़बूत','8 · विशेषज्ञ','9 · मास्टर','10 · पूरी ताक़त'],
  tips:['चाल से पहले पूछें: विरोधी क्या धमकी दे रहा है?','बच्चे से पूछें: "तुम्हें क्या लगता है वहाँ चलने पर क्या होगा?"','शुरू में प्यादों और घोड़ों से बीच का हिस्सा संभालें।','वज़ीर को ज़्यादा चलाने से पहले घोड़े और ऊँट निकालें।','राजा की सुरक्षा के लिए जल्दी कैसलिंग करें।','जीत ही नहीं, सोच की तारीफ़ करें: "तुमने पहले पूरा बोर्ड देखा। उससे मदद मिली।"','हार के बाद साथ देखें: "खेल कहाँ बदला? अगली बार क्या आज़माएँ?"','बच्चे से कहें कि वह आपको एक चाल या विचार सिखाए। सिखाने से याद पक्का होता है।','छोटे, ख़ुशनुमा खेल अक्सर एक लंबे, थका देने वाले खेल से बेहतर होते हैं।','ग़लतियाँ सीखने का हिस्सा हैं। वापस लें बटन से फिर कोशिश करें।']},
 ru:{name:'Русский',title:'Семейные шахматы',tag:'Играйте в шахматы, учитесь и радуйтесь вместе с семьёй',sub:'Играйте с компьютером бесплатно, на своём уровне. Без регистрации.',setup:'Партия',level:'Уровень',color:'Играть за',white:'Белых',black:'Чёрных',new:'Новая партия',undo:'Отменить ход',hint:'Подсказка',view3d:'3D-вид',viewFlat:'Плоский вид',coach:'Тренер',movesT:'Ходы',free:'Работает в вашем браузере: без ИИ, бесплатно, данные не отправляются.',yours:'Ваш ход',thinking:'Компьютер думает…',check:'Шах!',mateW:'Мат. Вы победили! Отличная игра.',mateL:'Мат. На этот раз выиграл компьютер. Посмотрим, где партия изменилась?',draw:'Ничья. Хорошая борьба!',lv:['1 · Первые шаги','2 · Новичок','3 · Учусь','4 · Расту','5 · Клубный','6 · Уверенный','7 · Сильный','8 · Эксперт','9 · Мастер','10 · Полная сила'],
  tips:['Перед ходом спросите себя: чем угрожает соперник?','Спросите ребёнка: «Как думаешь, что будет, если пойти туда?»','С самого начала занимайте центр пешками и конями.','Выводите коней и слонов, прежде чем много ходить ферзём.','Рокируйтесь пораньше, чтобы защитить короля.','Хвалите размышления, а не только победу: «Ты сначала посмотрел на всю доску. Это помогло».','После поражения посмотрите вместе: «Где партия изменилась? Что попробуем в следующий раз?»','Попросите ребёнка научить вас ходу или идее. Объясняя, лучше запоминаешь.','Короткие весёлые партии часто лучше одной долгой и утомительной.','Ошибки — часть учёбы. Попробуйте снова с кнопкой «Отменить ход».']},
 tr:{name:'Türkçe',title:'Aile satrancı',tag:'Satranç oynayın, öğrenin ve ailenizle keyfini çıkarın',sub:'Bilgisayara karşı ücretsiz, kendi seviyenizde oynayın. Hesap gerekmez.',setup:'Oyun',level:'Seviye',color:'Taraf',white:'Beyaz',black:'Siyah',new:'Yeni oyun',undo:'Geri al',hint:'İpucu',view3d:'3B görünüm',viewFlat:'Düz görünüm',coach:'Öğrenme koçu',movesT:'Hamleler',free:'Tarayıcınızda çalışır: yapay zekâ yok, ücret yok, veri gönderilmez.',yours:'Sıra sizde',thinking:'Bilgisayar düşünüyor…',check:'Şah!',mateW:'Şah mat. Kazandınız! Harika oynadınız.',mateL:'Şah mat. Bu sefer bilgisayar kazandı. Oyunun nerede değiştiğine bakalım mı?',draw:'Berabere. Güzel bir mücadeleydi!',lv:['1 · İlk adımlar','2 · Başlangıç','3 · Öğreniyor','4 · Gelişiyor','5 · Kulüp','6 · İstikrarlı','7 · Güçlü','8 · Uzman','9 · Usta','10 · Tam güç'],
  tips:['Hamleden önce sorun: rakibim neyi tehdit ediyor?','Çocuğunuza sorun: "Oraya oynarsan sence ne olur?"','Erkenden piyon ve atlarla merkezi kontrol edin.','Veziri çok oynatmadan önce at ve filleri çıkarın.','Şahı korumak için erken rok yapın.','Sadece kazanmayı değil, düşünmeyi övün: "Önce bütün tahtaya baktın. Bu işe yaradı."','Kayıptan sonra birlikte bakın: "Oyun nerede değişti? Bir dahaki sefere ne deneyelim?"','Çocuğunuzdan size bir hamle ya da fikir öğretmesini isteyin. Öğretmek akılda kalmasını sağlar.','Kısa ve neşeli oyunlar çoğu zaman uzun ve yorucu bir oyundan iyidir.','Hatalar öğrenmenin parçasıdır. Geri al ile yeniden deneyin.']}
};
let LANG = 'en';
try { const s = localStorage.getItem('pwl-lang'); if (s && L[s]) LANG = s; } catch(e) {}
if (LANG === 'en') { const n = (navigator.language || 'en').slice(0,2); if (L[n]) LANG = n; }
const T = k => (L[LANG] && L[LANG][k]) || L.en[k];
const MORE = {en:'Show it on the board',fa:'روی صفحه نشان بده',ar:'أظهرها على الرقعة',es:'Mostrar en el tablero',fr:'Montrer sur l’échiquier',pt:'Mostrar no tabuleiro',zh:'在棋盘上显示',hi:'बोर्ड पर दिखाएँ',ru:'Показать на доске',tr:'Tahtada göster'};
const SUGT = {en:'Suggested move',fa:'حرکت پیشنهادی',ar:'النقلة المقترحة',es:'Jugada sugerida',fr:'Coup suggéré',pt:'Lance sugerido',zh:'建议走法',hi:'सुझाई गई चाल',ru:'Предлагаемый ход',tr:'Önerilen hamle'};
const SUGW = {en:'Finding a good move for you…',fa:'در حال پیدا کردن یک حرکت خوب…',ar:'جارٍ البحث عن نقلة جيدة…',es:'Buscando una buena jugada…',fr:'Recherche d’un bon coup…',pt:'Procurando um bom lance…',zh:'正在为你寻找好棋…',hi:'आपके लिए अच्छी चाल ढूँढ़ रहे हैं…',ru:'Ищем хороший ход…',tr:'Senin için iyi bir hamle aranıyor…'};
const SUGX = {en:'The game is over. Press New game to play again.',fa:'بازی تمام شد. برای بازی دوباره «بازی جدید» را بزنید.',ar:'انتهت اللعبة. اضغط «لعبة جديدة» للعب مجددًا.',es:'La partida terminó. Pulsa Nueva partida para jugar otra vez.',fr:'La partie est finie. Appuyez sur Nouvelle partie pour rejouer.',pt:'A partida acabou. Toque em Nova partida para jogar de novo.',zh:'对局结束。点“新对局”再来一盘。',hi:'खेल खत्म। फिर खेलने के लिए नया खेल दबाएँ।',ru:'Партия окончена. Нажмите «Новая партия», чтобы сыграть снова.',tr:'Oyun bitti. Yeniden oynamak için Yeni oyun’a bas.'};
const PNAME = {en:{k:'King',q:'Queen',r:'Rook',b:'Bishop',n:'Knight',p:'Pawn'},fa:{k:'شاه',q:'وزیر',r:'رخ',b:'فیل',n:'اسب',p:'سرباز'},ar:{k:'الملك',q:'الوزير',r:'الرخ',b:'الفيل',n:'الحصان',p:'البيدق'},es:{k:'Rey',q:'Dama',r:'Torre',b:'Alfil',n:'Caballo',p:'Peón'},fr:{k:'Roi',q:'Dame',r:'Tour',b:'Fou',n:'Cavalier',p:'Pion'},pt:{k:'Rei',q:'Dama',r:'Torre',b:'Bispo',n:'Cavalo',p:'Peão'},zh:{k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'},hi:{k:'राजा',q:'वज़ीर',r:'हाथी',b:'ऊँट',n:'घोड़ा',p:'प्यादा'},ru:{k:'Король',q:'Ферзь',r:'Ладья',b:'Слон',n:'Конь',p:'Пешка'},tr:{k:'Şah',q:'Vezir',r:'Kale',b:'Fil',n:'At',p:'Piyon'}};
let sugg = null; let SUGON = false; try { SUGON = localStorage.getItem('pwl-sugg') === 'on'; } catch(e) {}
const SUGOFF = {en:'Turn the switch on to see a suggested move after each turn.',fa:'برای دیدن حرکت پیشنهادی بعد از هر نوبت، کلید را روشن کنید.',ar:'شغّل المفتاح لرؤية نقلة مقترحة بعد كل دور.',es:'Activa el interruptor para ver una jugada sugerida en cada turno.',fr:'Activez l’interrupteur pour voir un coup suggéré à chaque tour.',pt:'Ligue o botão para ver um lance sugerido a cada vez.',zh:'打开开关，每轮都会显示建议走法。',hi:'हर बारी के बाद सुझाई गई चाल देखने के लिए स्विच चालू करें।',ru:'Включите переключатель, чтобы видеть предлагаемый ход.',tr:'Her turdan sonra önerilen hamleyi görmek için düğmeyi aç.'};
const ONOFF = {en:['On','Off'],fa:['روشن','خاموش'],ar:['تشغيل','إيقاف'],es:['Sí','No'],fr:['Oui','Non'],pt:['Sim','Não'],zh:['开','关'],hi:['चालू','बंद'],ru:['Вкл','Выкл'],tr:['Açık','Kapalı']};
function fmtMove(mv){ const p = game.get(mv.slice(0,2)); const nm = (PNAME[LANG] || PNAME.en)[p ? p.type : 'p']; return nm + ':  ' + mv.slice(0,2) + ' \u2192 ' + mv.slice(2,4); }
function suggest(){
  sugg = null; hintMove = null; moreBtn.disabled = true; moreBtn.hidden = !SUGON;
  if (!SUGON) { tipEl.textContent = SUGOFF[LANG] || SUGOFF.en; return; }
  if (game.game_over()) { tipEl.textContent = SUGX[LANG] || SUGX.en; return; }
  if (game.turn() !== me) return;
  tipEl.textContent = SUGW[LANG] || SUGW.en; const g = ++gen;
  ask(mv => { if (g !== gen || !mv || mv === '(none)') return; sugg = mv; tipEl.textContent = fmtMove(mv); moreBtn.disabled = false; tipEl.classList.remove('flash'); void tipEl.offsetWidth; tipEl.classList.add('flash'); }, true);
}
const UNDONE = {en:'Move taken back. Your turn.',fa:'حرکت پس گرفته شد. نوبت شماست.',ar:'تم التراجع عن النقلة. دورك.',es:'Jugada deshecha. Te toca.',fr:'Coup annulé. À vous.',pt:'Lance desfeito. Sua vez.',zh:'已悔棋。轮到你了。',hi:'चाल वापस ली गई। आपकी बारी।',ru:'Ход отменён. Ваш ход.',tr:'Hamle geri alındı. Sıra sende.'};
const NOUNDO = {en:'Nothing to take back yet. Make a move first.',fa:'هنوز حرکتی برای پس گرفتن نیست. اول یک حرکت انجام دهید.',ar:'لا توجد نقلة للتراجع عنها بعد. حرّك أولًا.',es:'Aún no hay nada que deshacer. Haz una jugada primero.',fr:'Rien à annuler pour l’instant. Jouez d’abord un coup.',pt:'Ainda não há nada para desfazer. Faça um lance primeiro.',zh:'还没有可以悔的棋。先走一步。',hi:'अभी वापस लेने को कोई चाल नहीं। पहले एक चाल चलें।',ru:'Пока нечего отменять. Сначала сделайте ход.',tr:'Henüz geri alınacak hamle yok. Önce bir hamle yap.'};
const MEET = {en:'Meet the Chess Pieces',fa:'با مهره‌های شطرنج آشنا شوید',ar:'تعرّف على قطع الشطرنج',es:'Conoce las piezas de ajedrez',fr:'Découvre les pièces d’échecs',pt:'Conheça as peças de xadrez',zh:'认识棋子',hi:'शतरंज के मोहरों से मिलिए',ru:'Знакомьтесь: шахматные фигуры',tr:'Satranç Taşlarıyla Tanış'};
const MEETP = {en:'Curious how a chess piece moves? Click on it to find out!',fa:'کنجکاوید هر مهره چطور حرکت می‌کند؟ رویش بزنید تا ببینید!',ar:'هل تتساءل كيف تتحرك قطعة الشطرنج؟ اضغط عليها لتكتشف!',es:'¿Tienes curiosidad por cómo se mueve una pieza? ¡Tócala y descúbrelo!',fr:'Tu te demandes comment bouge une pièce ? Clique dessus pour le découvrir !',pt:'Curioso para saber como uma peça se move? Clique nela para descobrir!',zh:'想知道棋子怎么走吗？点一下就知道！',hi:'जानना चाहते हैं कि मोहरा कैसे चलता है? उस पर क्लिक करके देखिए!',ru:'Интересно, как ходит фигура? Нажми на неё и узнаешь!',tr:'Bir taşın nasıl hareket ettiğini merak mı ediyorsun? Üzerine tıkla ve öğren!'};
const DEMOCAP = {
en:{k:'One step in any direction.',q:'As far as she likes: straight or diagonal!',r:'As far as it likes, in straight lines.',b:'As far as it likes, on diagonals.',n:'An "L" shape, and it can jump over pieces!',p:'One step forward (two on its first move). It captures diagonally.'},
fa:{k:'یک خانه به هر طرف.',q:'هر چقدر بخواهد: مستقیم یا مورب!',r:'هر چقدر بخواهد، در خط‌های مستقیم.',b:'هر چقدر بخواهد، روی قطرها.',n:'به شکل «L»، و می‌تواند از روی مهره‌ها بپرد!',p:'یک خانه رو به جلو (در اولین حرکت دو خانه). مورب می‌زند.'},
ar:{k:'خطوة واحدة في أي اتجاه.',q:'إلى أي مسافة: مستقيم أو قطري!',r:'إلى أي مسافة، في خطوط مستقيمة.',b:'إلى أي مسافة، على الأقطار.',n:'على شكل حرف L، ويمكنه القفز فوق القطع!',p:'خطوة للأمام (خطوتان في أول نقلة). يأكل قطريًا.'},
es:{k:'Un paso en cualquier dirección.',q:'¡Tan lejos como quiera: recto o en diagonal!',r:'Tan lejos como quiera, en línea recta.',b:'Tan lejos como quiera, en diagonal.',n:'¡En forma de «L», y puede saltar sobre las piezas!',p:'Un paso adelante (dos en su primer movimiento). Captura en diagonal.'},
fr:{k:'Une case dans toutes les directions.',q:'Aussi loin qu’elle veut : tout droit ou en diagonale !',r:'Aussi loin qu’elle veut, en ligne droite.',b:'Aussi loin qu’il veut, en diagonale.',n:'En forme de « L », et il peut sauter par-dessus les pièces !',p:'Une case en avant (deux au premier coup). Il prend en diagonale.'},
pt:{k:'Uma casa em qualquer direção.',q:'Até onde quiser: reto ou na diagonal!',r:'Até onde quiser, em linha reta.',b:'Até onde quiser, na diagonal.',n:'Em forma de «L», e pode pular sobre as peças!',p:'Uma casa para frente (duas no primeiro lance). Captura na diagonal.'},
zh:{k:'向任何方向走一格。',q:'想走多远就走多远：直走或斜走！',r:'沿直线想走多远就走多远。',b:'沿斜线想走多远就走多远。',n:'走“日”字（L形），还能跳过其他棋子！',p:'向前走一格（第一步可走两格），斜着吃子。'},
hi:{k:'किसी भी दिशा में एक कदम।',q:'जितना चाहे उतना: सीधा या तिरछा!',r:'सीधी रेखाओं में जितना चाहे उतना।',b:'तिरछी रेखाओं में जितना चाहे उतना।',n:'"L" आकार में, और मोहरों के ऊपर से कूद सकता है!',p:'एक कदम आगे (पहली चाल में दो)। तिरछा मारता है।'},
ru:{k:'На одну клетку в любую сторону.',q:'Сколько угодно: прямо или по диагонали!',r:'Сколько угодно по прямой.',b:'Сколько угодно по диагонали.',n:'Буквой «Г» — и может перепрыгивать через фигуры!',p:'Вперёд на одну клетку (первым ходом — на две). Бьёт по диагонали.'},
tr:{k:'Her yöne bir adım.',q:'İstediği kadar: düz ya da çapraz!',r:'Düz çizgilerde istediği kadar.',b:'Çaprazlarda istediği kadar.',n:'"L" şeklinde ve taşların üzerinden atlayabilir!',p:'Bir adım ileri (ilk hamlesinde iki). Çapraz alır.'}};
const DBTN = {en:['▶ Watch again','Close'],fa:['▶ دوباره ببین','بستن'],ar:['▶ شاهد مرة أخرى','إغلاق'],es:['▶ Ver otra vez','Cerrar'],fr:['▶ Revoir','Fermer'],pt:['▶ Ver de novo','Fechar'],zh:['▶ 再看一次','关闭'],hi:['▶ फिर से देखें','बंद करें'],ru:['▶ Ещё раз','Закрыть'],tr:['▶ Tekrar izle','Kapat']};
const NOMV = {en:'No moves yet. Make your first move on the board, and every move will be listed here.',fa:'هنوز حرکتی انجام نشده. اولین حرکت را روی صفحه انجام دهید؛ همهٔ حرکت‌ها اینجا نوشته می‌شوند.',ar:'لا توجد نقلات بعد. حرّك أول قطعة على الرقعة، وستظهر كل النقلات هنا.',es:'Aún no hay jugadas. Haz tu primera jugada en el tablero y todas aparecerán aquí.',fr:'Aucun coup pour l’instant. Jouez votre premier coup sur l’échiquier, et chaque coup s’affichera ici.',pt:'Ainda não há lances. Faça seu primeiro lance no tabuleiro e todos aparecerão aqui.',zh:'还没有走棋。在棋盘上走出第一步，每一步都会列在这里。',hi:'अभी कोई चाल नहीं चली गई। बोर्ड पर पहली चाल चलें, हर चाल यहाँ दिखेगी।',ru:'Ходов пока нет. Сделайте первый ход на доске, и все ходы появятся здесь.',tr:'Henüz hamle yok. Tahtada ilk hamleni yap, tüm hamleler burada listelenecek.'};
const PIECES = {wk:'♚',wq:'♛',wr:'♜',wb:'♝',wn:'♞',wp:'♟',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
// level -> [Skill Level, movetime ms, depth]
const LEVELS = [[0,100,1],[2,150,2],[4,250,3],[6,350,5],[8,500,7],[10,700,9],[13,900,11],[16,1200,13],[18,1600,16],[20,2500,22]];
const game = new Chess();
const boardEl = document.getElementById('board'), statusEl = document.getElementById('status'), movesEl = document.getElementById('moves'), tipEl = document.getElementById('tip');
let drawLand = false;
let me = 'w', sel = null, legal = [], last = null, hintMove = null, busy = false, tipN = 0, pendingPromo = null;
let engine = null, engineReady = false, onBest = null, skipBest = 0, gen = 0;
try {
  engine = new Worker('stockfish.js');
  engine.onmessage = e => {
    const line = String(e.data || '');
    if (line === 'uciok' || line === 'readyok') engineReady = true;
    if (line.startsWith('bestmove')) { if (skipBest) { skipBest--; return; } const mv = line.split(' ')[1]; const cb = onBest; onBest = null; if (cb) cb(mv); }
  };
  engine.postMessage('uci'); engine.postMessage('isready');
} catch(e) { engine = null; }
function ask(cb, strong){
  if (!engine) { const ms = game.moves({verbose:true}); const m = ms[Math.floor(Math.random()*ms.length)]; setTimeout(() => cb(m ? m.from + m.to + (m.promotion || '') : null), 300); return; }
  const lv = strong ? [20, 800, 12] : LEVELS[+document.getElementById('level').value];
  if (onBest && engine) { skipBest++; engine.postMessage('stop'); }
  onBest = cb;
  engine.postMessage('setoption name Skill Level value ' + lv[0]);
  engine.postMessage('position fen ' + game.fen());
  engine.postMessage('go depth ' + lv[2] + ' movetime ' + lv[1]);
}
const files = 'abcdefgh';
function sqName(r, f){ return files[f] + (8 - r); }
function draw(){
  boardEl.textContent = '';
  const flip = me === 'b';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const r = flip ? 7 - i : i, f = flip ? 7 - j : j, name = sqName(r, f);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sq ' + ((r + f) % 2 ? 'd' : 'l'); b.dataset.sq = name;
    const p = game.get(name);
    b.setAttribute('aria-label', name + (p ? ' ' + (p.color === 'w' ? T('white') : T('black')) + ' ' + p.type : ''));
    if (p) { const s = document.createElement('span'); s.className = 'pc ' + p.color + p.type; s.setAttribute('aria-hidden','true'); b.append(s); }
    if (sel === name) b.classList.add('sel');
    if (last && (last.from === name || last.to === name)) b.classList.add('last');
    if (last && last.to === name && drawLand) b.classList.add('land');
    if (hintMove && (hintMove.slice(0,2) === name || hintMove.slice(2,4) === name)) b.classList.add('hint');
    const lm = legal.find(m => m.to === name); if (lm) { const d = document.createElement('span'); d.className = p ? 'cap' : 'dot'; b.append(d); }
    if (j === 0) { const c = document.createElement('span'); c.className = 'co r'; c.textContent = 8 - r; b.append(c); }
    if (i === 7) { const c = document.createElement('span'); c.className = 'co f'; c.textContent = files[f]; b.append(c); }
    b.addEventListener('click', () => click(name));
    boardEl.append(b);
  }
  const h = game.history(); movesEl.textContent = '';
  if (!h.length) { const p = document.createElement('p'); p.className = 'nomv'; p.textContent = NOMV[LANG] || NOMV.en; movesEl.append(p); }
  for (let k = 0; k < h.length; k += 2) { const row = document.createElement('div'); row.className = 'mrow'; const n = document.createElement('b'); n.textContent = (k/2 + 1) + '.'; const a = document.createElement('span'); a.textContent = h[k]; const c = document.createElement('span'); c.textContent = h[k+1] || ''; row.append(n, a, c); movesEl.append(row); }
  movesEl.scrollTop = movesEl.scrollHeight;
  status();
}
function status(){
  let s = '';
  if (game.in_checkmate()) s = game.turn() === me ? T('mateL') : T('mateW');
  else if (game.in_draw() || game.in_stalemate() || game.in_threefold_repetition()) s = T('draw');
  else if (busy) s = T('thinking');
  else s = T('yours') + (game.in_check() ? ' · ' + T('check') : '');
  statusEl.textContent = s;
  document.getElementById('undo').disabled = false;
  document.getElementById('hint').disabled = busy || game.game_over() || game.turn() !== me;
}
function click(name){
  if (busy || game.game_over() || game.turn() !== me) return;
  const p = game.get(name);
  if (sel && legal.some(m => m.to === name)) {
    const mv = legal.find(m => m.to === name);
    if (mv.flags.includes('p')) { promo(sel, name); return; }
    play(sel, name); return;
  }
  if (p && p.color === me) { sel = name; legal = game.moves({square:name, verbose:true}); }
  else { sel = null; legal = []; }
  draw();
}
function promo(from, to){
  const box = document.getElementById('promoBtns'); box.textContent = '';
  ['q','r','b','n'].forEach(t => { const b = document.createElement('button'); b.type = 'button'; const pi = document.createElement('span'); pi.className = 'pc ' + me + t; b.append(pi); b.setAttribute('aria-label', t); b.addEventListener('click', () => { document.getElementById('promo').hidden = true; play(from, to, t); }); box.append(b); });
  document.getElementById('promo').hidden = false;
}
function play(from, to, promotion){
  const m = game.move({from, to, promotion: promotion || 'q'});
  sel = null; legal = []; hintMove = null;
  if (!m) { draw(); return; }
  last = m; tipEl.textContent = ''; moreBtn.disabled = true; drawLand = true; draw(); drawLand = false;
  if (!game.game_over()) computer();
}
function computer(){
  busy = true; status(); const g = ++gen;
  ask(mv => {
    if (g !== gen) return;
    busy = false;
    if (mv && mv !== '(none)') { const m = game.move({from: mv.slice(0,2), to: mv.slice(2,4), promotion: mv[4] || 'q'}); if (m) last = m; }
    drawLand = true; draw(); drawLand = false;
    suggest();
  });
}
function nextTip(){ const tips = T('tips'); tipEl.textContent = tips[tipN++ % tips.length]; }
function newGame(){
  if (engine) engine.postMessage('ucinewgame');
  game.reset(); sel = null; legal = []; last = null; hintMove = null; busy = false; if (onBest && engine) { skipBest++; engine.postMessage('stop'); } onBest = null; gen++;
  me = document.getElementById('color').value; draw(); suggest();
  if (me === 'b') computer();
}
document.getElementById('newg').addEventListener('click', newGame);
document.getElementById('undo').addEventListener('click', () => { if (busy) { if (onBest && engine) { skipBest++; engine.postMessage('stop'); } onBest = null; gen++; busy = false; } if (!game.history().length) { draw(); statusEl.textContent = '↺ ' + (NOUNDO[LANG] || NOUNDO.en); statusEl.classList.remove('flash'); void statusEl.offsetWidth; statusEl.classList.add('flash'); return; } game.undo(); if (game.turn() !== me && game.history().length) game.undo(); sel = null; legal = []; hintMove = null; const h = game.history({verbose:true}); last = h[h.length-1] || null; draw(); if (game.turn() !== me) computer(); else suggest(); statusEl.textContent = '↺ ' + (UNDONE[LANG] || UNDONE.en); statusEl.classList.remove('flash'); void statusEl.offsetWidth; statusEl.classList.add('flash'); });
document.getElementById('hint').addEventListener('click', () => { if (busy || game.turn() !== me) return; if (sugg) { hintMove = sugg; draw(); return; } busy = true; status(); ask(mv => { busy = false; hintMove = mv; if (mv && mv !== '(none)') { sugg = mv; tipEl.textContent = fmtMove(mv); moreBtn.disabled = false; } draw(); }); });
function applyLang(){
  document.documentElement.lang = LANG; document.documentElement.dir = (LANG === 'fa' || LANG === 'ar') ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
  const lvSel = document.getElementById('level'), v = lvSel.value || '1'; lvSel.textContent = '';
  T('lv').forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; lvSel.append(o); }); lvSel.value = v;
  status(); if (typeof setMore === 'function') { setMore(); if (sugg) tipEl.textContent = fmtMove(sugg); }
}
const ls = document.getElementById('lang');
Object.keys(L).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = L[k].name; ls.append(o); });
ls.value = LANG; ls.addEventListener('change', () => { LANG = ls.value; try { localStorage.setItem('pwl-lang', LANG); } catch(e) {} applyLang(); draw(); setMore(); });
const moreBtn = document.getElementById('moreTip'); function setMeet(){ document.getElementById('meetH').textContent = MEET[LANG] || MEET.en; document.getElementById('meetP').textContent = MEETP[LANG] || MEETP.en; if (window.demoLang) window.demoLang(); const pn = PNAME[LANG] || PNAME.en; document.querySelectorAll('.mp .mpc').forEach(f => { f.textContent = pn[f.dataset.pc]; }); }
function setMore(){ setMeet();  const oo = ONOFF[LANG] || ONOFF.en; document.getElementById('sugOnL').textContent = SUGON ? oo[0] : oo[1]; if (!SUGON) tipEl.textContent = SUGOFF[LANG] || SUGOFF.en; moreBtn.textContent = '👁 ' + (MORE[LANG] || MORE.en); document.getElementById('sugH').textContent = '💡 ' + (SUGT[LANG] || SUGT.en); } setMore();
const sugOn = document.getElementById('sugOn'); sugOn.checked = SUGON;
sugOn.addEventListener('change', () => { SUGON = sugOn.checked; try { localStorage.setItem('pwl-sugg', SUGON ? 'on' : 'off'); } catch(e) {} setMore(); if (SUGON) { if (!busy) suggest(); } else { gen++; if (!busy && onBest && engine) { skipBest++; engine.postMessage('stop'); onBest = null; } suggest(); draw(); } });
moreBtn.addEventListener('click', () => { if (sugg && game.turn() === me) { hintMove = sugg; draw(); } });
if (!game.history().length && game.turn() === me) setTimeout(suggest, 600);
let TILT = true; try { if (localStorage.getItem('pwl-view') === 'flat') TILT = false; } catch(e) {}
const viewBtn = document.getElementById('view'), wrapEl = document.querySelector('.boardwrap');
function setView(){ wrapEl.classList.toggle('tilt', TILT); viewBtn.textContent = '\u265F ' + T(TILT ? 'viewFlat' : 'view3d'); viewBtn.setAttribute('aria-pressed', TILT ? 'true' : 'false'); }
viewBtn.addEventListener('click', () => { TILT = !TILT; try { localStorage.setItem('pwl-view', TILT ? '3d' : 'flat'); } catch(e) {} setView(); });
ls.addEventListener('change', setView);
applyLang(); draw(); setView();
(() => {
  const dlg = document.getElementById('demo'), bd = document.getElementById('dboard'), cap = document.getElementById('demoCap'), ttl = document.getElementById('demoT');
  if (!dlg || !bd) return;
  const N = 7; let cur = null, timers = [];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sqs = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = document.createElement('div'); d.className = 'dsq ' + ((x + y) % 2 ? 'd' : 'l'); bd.append(d); sqs.push(d); }
  const at = (x, y) => sqs[y * N + x];
  const place = (el, x, y) => { el.style.left = (x * 100 / N) + '%'; el.style.top = (y * 100 / N) + '%'; };
  const later = (ms, f) => timers.push(setTimeout(f, RM ? Math.min(ms, 60) : ms));
  const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  function rays(x, y, dirs, far){ const out = []; dirs.forEach(([dx, dy]) => { let i = 1; while (inB(x + dx*i, y + dy*i)) { out.push([x + dx*i, y + dy*i, i]); if (!far) break; i++; } }); return out; }
  const ST = [[1,0],[-1,0],[0,1],[0,-1]], DG = [[1,1],[-1,-1],[1,-1],[-1,1]];
  // each plan: piece start, extra pieces, lit squares (with delay order), captures, path of moves
  const PLAN = {
    k: () => ({ me:[3,3], lit: rays(3,3,[...ST,...DG],false), path:[[4,2],[3,3],[2,4],[3,3]] }),
    q: () => ({ me:[3,3], lit: rays(3,3,[...ST,...DG],true), path:[[3,0],[3,3],[6,6],[3,3],[0,3],[3,3]] }),
    r: () => ({ me:[3,3], lit: rays(3,3,ST,true), path:[[3,0],[3,3],[6,3],[3,3]] }),
    b: () => ({ me:[3,3], lit: rays(3,3,DG,true), path:[[0,0],[3,3],[6,6],[3,3]] }),
    n: () => ({ me:[3,3], others:[[3,2,'bp'],[4,3,'bp'],[3,4,'bp'],[2,3,'bp']], lit: [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]].map(([dx,dy],i)=>[3+dx,3+dy,i+1]), path:[[4,1],[3,3],[1,4],[3,3]], jump:true }),
    p: () => ({ me:[3,5], others:[[2,3,'bn'],[4,3,'bp']], lit:[[3,4,1],[3,3,2]], caps:[[2,4,3],[4,4,3]], others2:[[2,4,'br'],[4,4,'bb']], path:[[3,3],[3,5],[3,4],[3,5],['cap',4,4]] })
  };
  function clear(){ timers.forEach(clearTimeout); timers = []; sqs.forEach(q => q.classList.remove('go','cap')); bd.querySelectorAll('.dpc').forEach(e => e.remove()); }
  function piece(code, x, y, me){ const e = document.createElement('div'); e.className = 'dpc' + (me ? ' me' : ''); e.style.backgroundImage = "url('pieces/" + code + ".webp')"; place(e, x, y); bd.append(e); return e; }
  function run(t){
    clear(); const p = PLAN[t]();
    const me = piece('w' + t, p.me[0], p.me[1], true);
    const others = {};
    (p.others || []).forEach(([x,y,c]) => { if (t !== 'p') piece(c, x, y); });
    if (t === 'p') (p.others2 || []).forEach(([x,y,c]) => { others[x+','+y] = piece(c, x, y); });
    let tm = 500;
    const lit = p.lit.slice().sort((a,b) => a[2] - b[2]);
    lit.forEach(([x,y,o]) => { later(tm + o * 120, () => at(x,y).classList.add('go')); });
    tm += (lit.length ? lit[lit.length-1][2] : 1) * 120 + 350;
    (p.caps || []).forEach(([x,y,o]) => { later(tm, () => at(x,y).classList.add('cap')); });
    if (p.caps) tm += 450;
    tm += 300;
    (p.path || []).forEach(step => {
      if (step[0] === 'cap') { const [, x, y] = step; later(tm, () => { place(me, x, y); }); later(tm + 400, () => { const o = others[x+','+y]; if (o) o.classList.add('gone'); }); tm += 1000; return; }
      const [x,y] = step;
      later(tm, () => { if (p.jump) { me.classList.remove('jump'); void me.offsetWidth; me.classList.add('jump'); } place(me, x, y); });
      tm += 800;
    });
  }
  function open(t){
    cur = t; const pn = (PNAME[LANG] || PNAME.en); ttl.textContent = pn[t];
    cap.textContent = (DEMOCAP[LANG] || DEMOCAP.en)[t];
    window.demoLang();
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    run(t);
  }
  function close(){ clear(); if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); } }
  window.demoLang = () => { const b = DBTN[LANG] || DBTN.en; document.getElementById('demoAgain').textContent = b[0]; document.getElementById('demoClose').textContent = b[1]; document.getElementById('demoX').setAttribute('aria-label', b[1]); dlg.dir = (LANG === 'fa' || LANG === 'ar') ? 'rtl' : 'ltr'; if (cur && dlg.open) { ttl.textContent = (PNAME[LANG] || PNAME.en)[cur]; cap.textContent = (DEMOCAP[LANG] || DEMOCAP.en)[cur]; } };
  document.querySelectorAll('[data-demo]').forEach(b => b.addEventListener('click', () => open(b.dataset.demo)));
  document.getElementById('demoAgain').addEventListener('click', () => cur && run(cur));
  document.getElementById('demoClose').addEventListener('click', close);
  document.getElementById('demoX').addEventListener('click', close);
  dlg.addEventListener('close', clear);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  bd.style.direction = 'ltr';
  window.demoLang();
})();
}

