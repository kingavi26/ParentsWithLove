/* Language picker for the landing page (top of the page, in the nav).
   Same 10 languages as the family chess game. Translates the top of the
   page (nav, hero, chat box, "Keep the conversation going", "Understand
   your child", library heading) and asks the chatbot to reply in the
   chosen language. Sections further down, and the 192 library answers,
   stay in English; a short notice says so.

   English text is never stored here: on the first switch away from
   English, each element's current text (which may be an admin's Design
   Mode edit) is remembered, and restored when English is picked again.
   Design Mode editing only happens in English (the picker resets to it).
   The choice is remembered per browser in localStorage. */
(function () {
  "use strict";

  var LANGS = [
    ["en", "English"], ["fa", "فارسی"], ["es", "Español"], ["ar", "العربية"], ["fr", "Français"],
    ["pt", "Português"], ["zh", "中文"], ["hi", "हिन्दी"], ["ru", "Русский"], ["tr", "Türkçe"]
  ];
  var RTL = { fa: true, ar: true };

  var T = {
    es: {
      "no-signup": "✓ Sin registro. No necesitas correo electrónico.",
      _name: "Spanish",
      "nav-chess-link": "Jugar ajedrez", "nav-login-link": "Acceso a la app", "nav-cta": "Obtener la app gratis",
      "hero-eyebrow": "Nuevo",
      "hero-headline-plain": "Sepa qué decir, cómo decirlo", "hero-headline-accent": "y cuándo decirlo.",
      "hero-trust-line": "📚 Nuestras respuestas se escriben primero a partir de fuentes verificadas, como la OMS, los CDC y la Academia Americana de Pediatría, y las muestran para que pueda comprobarlas.",
      "voice-talk-btn": "Hablar con el chatbot en voz alta",
      "voice-practice-btn": "Practicar en voz alta",
      "hero-hook": "Criar a un hijo es difícil. Encontrar las palabras correctas no tiene por qué serlo.",
      "hero-lede": "Reciba orientación práctica para padres, basada en la investigación, desde el nacimiento hasta los 18 años, cuando la necesite.",
      "hero-ask-btn": "Haga su primera pregunta 👇",
      "practice-btn": "Practique una conversación difícil con su hijo, antes de la real",
      "practice-btn-desc": "El chatbot actúa como su hijo. Usted practica qué decir antes de la conversación real. Al final, recibirá comentarios amables, una puntuación y mejores palabras para probar.",
      "hero-explore-btn": "Explore 192 preguntas reales de padres y sus respuestas",
      "hero-try-label": "Haga su pregunta", "hero-try-send-btn": "Preguntar",
      "hero-beta-label": "¿Quiere la app completa que recuerda a su familia? Únase a la beta gratuita.",
      "hero-cta-btn": "Acceso beta",
      "hero-signup-note": "Gratis durante la beta. Un solo correo cuando haya un lugar para usted. Sin spam; puede darse de baja cuando quiera.",
      "try-eyebrow": "Pruébelo ahora", "try-heading": "Pregunte sobre su hijo",
      "try-subheading": "Describa lo que está pasando. Elija la edad de su hijo abajo o simplemente menciónela. Recibirá pasos prácticos y tranquilos, y las palabras exactas que puede decir.",
      "try-scope-note": "Este sitio es solo para preguntas de crianza. Las preguntas sobre la salud, el sueño, el desarrollo, la ansiedad, los trastornos de salud mental o la agresividad grave son para el médico de su hijo o hija. En una crisis, llame o envíe un mensaje al 988, o llame al 911.",
      "try-age-label": "Edad de su hijo (opcional)", "try-age-none": "Sin indicar", "try-age-under1": "Menos de 1", "try-age-hint": "Se guarda en este dispositivo y se usa en cada respuesta.",
      "try-send-btn": "Preguntar",
      "try-note": "Por favor, no incluya nombres ni otros datos que identifiquen a su familia. Las preguntas que se hacen aquí se guardan para que nuestro equipo pueda mejorar las respuestas. Esta es orientación educativa generada por IA, no consejo médico ni psicológico. En una emergencia, llame al 911 o al número de emergencias de su país.",
      "crisis-988": "En EE. UU., si su hijo o usted están en crisis o pensando en el suicidio, llame o envíe un mensaje de texto al 988 (Línea de Prevención del Suicidio y Crisis), a cualquier hora, de día o de noche.",
      "mic-label": "Diga su pregunta",
      "mic-label-answer": "Diga su respuesta",
      "mic-hint": "🎤 Escriba o hable en 10 idiomas.",
      "keep-going-heading": "Cada niño es diferente. Siga la conversación.",
      "keep-going-body": "Si la primera sugerencia no funciona, vuelva y cuéntenos qué pasó. Juntos podemos explorar distintas formas de entender y apoyar a su hijo.",
      "keep-going-cta-ai": "Continuar con nuestro chatbot de crianza con IA",
      "keep-going-ai-note": "Estará conversando con una IA, no con un profesional humano. No reemplaza al médico de su hijo, a un psicólogo ni a otro profesional calificado.",
      "understand-eyebrow": "Entienda a su hijo",
      "understand-heading": "Entienda lo que su hijo podría estar pensando y sintiendo",
      "understand-intro": "Explore lo que su hijo puede estar pensando, sintiendo y necesitando. Nuestro chatbot se basa en investigaciones de desarrollo infantil y psicología para ayudarle a entender mejor el comportamiento de su hijo y responder con comprensión, paciencia y amor.",
      "understand-intro-note": "Son posibilidades basadas en la investigación, no diagnósticos psicológicos.",
      "understand-subheading": "Describa lo que su hijo hizo o dijo, y su edad. Nuestro chatbot de crianza con IA le ayuda a explorar:",
      "understand-1": "Lo que su hijo podría estar pensando", "understand-2": "Lo que su hijo podría estar sintiendo",
      "understand-3": "Lo que su hijo podría necesitar", "understand-4": "Lo que usted puede hacer", "understand-5": "Lo que usted puede decir",
      "understand-note": "Son posibles explicaciones basadas en el desarrollo infantil, no un diagnóstico ni una respuesta definitiva. Usted es quien mejor conoce a su hijo.",
      "understand-btn": "Entender a mi hijo",
      "library-heading-356": "192 preguntas reales de padres. Respuestas prácticas basadas en la investigación.",
      "library-subheading-356": "¿Prefiere no usar el chatbot? No hace falta. Explore por categoría o busque entre 164 respuestas listas. Su búsqueda se queda en su dispositivo. (Las respuestas están en inglés.)",
      _phHero: "Haga su pregunta…", _phTry: "Haga su pregunta…",
      _notice: "Esta parte de la página está traducida. El chatbot le responderá en español. Algunas secciones más abajo y la biblioteca de preguntas siguen en inglés."
    },
    fr: {
      "no-signup": "✓ Sans inscription. Aucune adresse e-mail requise.",
      _name: "French",
      "nav-chess-link": "Jouer aux échecs", "nav-login-link": "Connexion à l'app", "nav-cta": "Obtenir l'app gratuite",
      "hero-eyebrow": "Nouveau",
      "hero-headline-plain": "Savoir quoi dire, comment le dire", "hero-headline-accent": "et quand le dire.",
      "hero-trust-line": "📚 Nos réponses sont d'abord rédigées à partir de sources vérifiées, comme l'OMS, les CDC et l'Académie américaine de pédiatrie, et les affichent pour que vous puissiez vérifier.",
      "voice-talk-btn": "Parler au chatbot à voix haute",
      "voice-practice-btn": "S'entraîner à voix haute",
      "hero-hook": "Être parent, c'est difficile. Trouver les bons mots ne devrait pas l'être.",
      "hero-lede": "Des conseils pratiques pour les parents, fondés sur la recherche, de la naissance à 18 ans, quand vous en avez besoin.",
      "hero-ask-btn": "Posez votre première question 👇",
      "practice-btn": "Entraînez-vous à une conversation difficile avec votre enfant, avant la vraie",
      "practice-btn-desc": "Le chatbot joue le rôle de votre enfant. Vous vous entraînez à ce que vous direz avant la vraie conversation. À la fin, vous recevez des retours bienveillants, une note et de meilleures phrases à essayer.",
      "hero-explore-btn": "Découvrez 192 vraies questions de parents et leurs réponses",
      "hero-try-label": "Posez votre question", "hero-try-send-btn": "Demander",
      "hero-beta-label": "Vous voulez l'application complète qui se souvient de votre famille ? Rejoignez la bêta gratuite.",
      "hero-cta-btn": "Accès bêta",
      "hero-signup-note": "Gratuit pendant la bêta. Un seul e-mail quand votre place est prête. Pas de spam, désinscription à tout moment.",
      "try-eyebrow": "Essayez maintenant", "try-heading": "Posez une question sur votre enfant",
      "try-subheading": "Décrivez ce qui se passe. Choisissez l'âge de votre enfant ci-dessous, ou indiquez-le simplement. Vous recevrez des étapes calmes et pratiques, et les mots exacts à dire.",
      "try-scope-note": "Ce site est réservé aux questions d'éducation. Les questions sur la santé, le sommeil, le développement, l'anxiété, les troubles de santé mentale ou l'agressivité grave relèvent du médecin de votre enfant. En cas de crise, appelez ou écrivez au 988, ou appelez le 911.",
      "try-age-label": "Âge de votre enfant (facultatif)", "try-age-none": "Non indiqué", "try-age-under1": "Moins d'1 an", "try-age-hint": "Enregistré sur cet appareil et utilisé pour chaque réponse.",
      "try-send-btn": "Demander",
      "try-note": "Merci de ne pas inclure de noms ni d'autres détails qui identifient votre famille. Les questions posées ici sont enregistrées pour que notre équipe puisse améliorer les réponses. Il s'agit de conseils éducatifs générés par l'IA, pas d'un avis médical ou psychologique. En cas d'urgence, appelez le 911 ou le numéro d'urgence local.",
      "crisis-988": "Aux États-Unis, si votre enfant ou vous êtes en crise ou avez des idées suicidaires, appelez ou envoyez un SMS au 988 (Suicide and Crisis Lifeline), à toute heure, de jour comme de nuit.",
      "mic-label": "Dites votre question",
      "mic-label-answer": "Dites votre réponse",
      "mic-hint": "🎤 Écrivez ou parlez en 10 langues.",
      "keep-going-heading": "Chaque enfant est différent. Continuons la conversation.",
      "keep-going-body": "Si la première suggestion ne fonctionne pas, revenez nous dire ce qui s'est passé. Ensemble, nous pouvons explorer d'autres façons de comprendre et d'aider votre enfant.",
      "keep-going-cta-ai": "Continuer avec notre chatbot parental IA",
      "keep-going-ai-note": "Vous discutez avec une IA, pas avec un professionnel humain. Elle ne remplace pas le médecin de votre enfant, un psychologue ou un autre professionnel qualifié.",
      "understand-eyebrow": "Comprendre votre enfant",
      "understand-heading": "Comprendre ce que votre enfant pense et ressent peut-être",
      "understand-intro": "Découvrez ce que votre enfant pense, ressent et ce dont il a besoin. Notre chatbot s'appuie sur la recherche en développement de l'enfant et en psychologie pour vous aider à mieux comprendre le comportement de votre enfant et à y répondre avec compréhension, patience et amour.",
      "understand-intro-note": "Ce sont des pistes fondées sur la recherche, pas des diagnostics psychologiques.",
      "understand-subheading": "Décrivez ce que votre enfant a fait ou dit, et son âge. Notre chatbot parental IA vous aide à explorer :",
      "understand-1": "Ce que votre enfant pense peut-être", "understand-2": "Ce que votre enfant ressent peut-être",
      "understand-3": "Ce dont votre enfant a peut-être besoin", "understand-4": "Ce que vous pouvez faire", "understand-5": "Ce que vous pouvez dire",
      "understand-note": "Ce sont des explications possibles fondées sur le développement de l'enfant, pas un diagnostic ni une réponse définitive. C'est vous qui connaissez le mieux votre enfant.",
      "understand-btn": "Comprendre mon enfant",
      "library-heading-356": "192 vraies questions de parents. Des réponses pratiques fondées sur la recherche.",
      "library-subheading-356": "Vous préférez ne pas utiliser le chatbot ? Pas de problème. Parcourez les catégories ou cherchez parmi 164 réponses prêtes. Votre recherche reste sur votre appareil. (Les réponses sont en anglais.)",
      _phHero: "Posez votre question…", _phTry: "Posez votre question…",
      _notice: "Cette partie de la page est traduite. Le chatbot vous répondra en français. Certaines sections plus bas et la bibliothèque de questions restent en anglais."
    },
    pt: {
      "no-signup": "✓ Sem cadastro. Não precisa de e-mail.",
      _name: "Portuguese",
      "nav-chess-link": "Jogar xadrez", "nav-login-link": "Entrar no app", "nav-cta": "Baixe o app grátis",
      "hero-eyebrow": "Novo",
      "hero-headline-plain": "Saiba o que dizer, como dizer", "hero-headline-accent": "e quando dizer.",
      "hero-trust-line": "📚 Nossas respostas são escritas primeiro a partir de fontes verificadas, como a OMS, o CDC e a Academia Americana de Pediatria, e mostram essas fontes para você conferir.",
      "voice-talk-btn": "Falar com o chatbot em voz alta",
      "voice-practice-btn": "Praticar em voz alta",
      "hero-hook": "Criar filhos é difícil. Encontrar as palavras certas não precisa ser.",
      "hero-lede": "Receba orientações práticas para pais, baseadas em pesquisas, do nascimento aos 18 anos, sempre que precisar.",
      "hero-ask-btn": "Faça sua primeira pergunta 👇",
      "practice-btn": "Pratique uma conversa difícil com seu filho, antes da conversa real",
      "practice-btn-desc": "O chatbot faz o papel do seu filho. Você pratica o que dizer antes da conversa real. No final, você recebe um retorno gentil, uma nota e palavras melhores para tentar.",
      "hero-explore-btn": "Explore 192 perguntas reais de pais e respostas",
      "hero-try-label": "Faça sua pergunta", "hero-try-send-btn": "Perguntar",
      "hero-beta-label": "Quer o app completo que se lembra da sua família? Participe da beta gratuita.",
      "hero-cta-btn": "Acesso beta",
      "hero-signup-note": "Grátis durante a beta. Um único e-mail quando sua vaga abrir. Sem spam, cancele quando quiser.",
      "try-eyebrow": "Experimente agora", "try-heading": "Pergunte sobre seu filho",
      "try-subheading": "Descreva o que está acontecendo. Escolha a idade do seu filho abaixo ou apenas mencione-a. Você receberá passos práticos e calmos, e as palavras exatas para dizer.",
      "try-scope-note": "Este site é apenas para perguntas sobre educação dos filhos. Perguntas sobre saúde, sono, desenvolvimento, ansiedade, transtornos de saúde mental ou agressividade grave são para o médico do seu filho ou filha. Em uma crise, ligue ou mande mensagem para o 988, ou ligue para o 911.",
      "try-age-label": "Idade do seu filho (opcional)", "try-age-none": "Não informada", "try-age-under1": "Menos de 1", "try-age-hint": "Fica salva neste aparelho e é usada em todas as respostas.",
      "try-send-btn": "Perguntar",
      "try-note": "Por favor, não inclua nomes nem outros detalhes que identifiquem sua família. As perguntas feitas aqui são salvas para que nossa equipe possa melhorar as respostas. Esta é uma orientação educativa gerada por IA, não um conselho médico ou psicológico. Em uma emergência, ligue para o 911 ou para o número de emergência local.",
      "crisis-988": "Nos EUA, se seu filho ou você estiverem em crise ou pensando em suicídio, ligue ou envie uma mensagem para o 988 (Suicide and Crisis Lifeline), a qualquer hora, dia ou noite.",
      "mic-label": "Fale sua pergunta",
      "mic-label-answer": "Fale sua resposta",
      "mic-hint": "🎤 Digite ou fale em 10 idiomas.",
      "keep-going-heading": "Cada criança é diferente. Continue a conversa.",
      "keep-going-body": "Se a primeira sugestão não funcionar, volte e conte o que aconteceu. Juntos, podemos explorar outras formas de entender e apoiar seu filho.",
      "keep-going-cta-ai": "Continuar com nosso chatbot de parentalidade com IA",
      "keep-going-ai-note": "Você estará conversando com uma IA, não com um profissional humano. Ela não substitui o médico do seu filho, um psicólogo ou outro profissional qualificado.",
      "understand-eyebrow": "Entenda seu filho",
      "understand-heading": "Entenda o que seu filho pode estar pensando e sentindo",
      "understand-intro": "Explore o que seu filho pode estar pensando, sentindo e precisando. Nosso chatbot se baseia em pesquisas sobre desenvolvimento infantil e psicologia para ajudar você a entender melhor o comportamento do seu filho e responder com compreensão, paciência e amor.",
      "understand-intro-note": "São possibilidades baseadas em pesquisas, não diagnósticos psicológicos.",
      "understand-subheading": "Descreva o que seu filho fez ou disse, e a idade dele. Nosso chatbot de parentalidade com IA ajuda você a explorar:",
      "understand-1": "O que seu filho pode estar pensando", "understand-2": "O que seu filho pode estar sentindo",
      "understand-3": "Do que seu filho pode estar precisando", "understand-4": "O que você pode fazer", "understand-5": "O que você pode dizer",
      "understand-note": "São explicações possíveis, baseadas no desenvolvimento infantil, não um diagnóstico nem uma resposta definitiva. Você é quem melhor conhece seu filho.",
      "understand-btn": "Entender meu filho",
      "library-heading-356": "192 perguntas reais de pais. Respostas práticas baseadas em pesquisas.",
      "library-subheading-356": "Prefere não usar o chatbot? Não precisa. Navegue por categoria ou pesquise entre 164 respostas prontas. Sua pesquisa fica no seu dispositivo. (As respostas estão em inglês.)",
      _phHero: "Faça sua pergunta…", _phTry: "Faça sua pergunta…",
      _notice: "Esta parte da página está traduzida. O chatbot vai responder em português. Algumas seções mais abaixo e a biblioteca de perguntas continuam em inglês."
    },
    fa: {
      "no-signup": "✓ بدون ثبت‌نام. نیازی به ایمیل نیست.",
      _name: "Persian (Farsi)",
      "nav-chess-link": "بازی شطرنج", "nav-login-link": "ورود به برنامه", "nav-cta": "دریافت برنامه رایگان",
      "hero-eyebrow": "جدید",
      "hero-headline-plain": "بدانید چه بگویید، چطور بگویید", "hero-headline-accent": "و کی بگویید.",
      "hero-trust-line": "📚 جواب‌های ما اول از روی منبع‌های چک‌شده نوشته می‌شن، مثل سازمان جهانی بهداشت، CDC و آکادمی اطفال آمریکا، و منبع‌ها رو نشون می‌دن تا خودتون چک کنید.",
      "voice-talk-btn": "با صدای بلند با چت‌بات صحبت کنید",
      "voice-practice-btn": "تمرین با صدای بلند",
      "hero-hook": "فرزندپروری سخت است. پیدا کردن کلمات درست لازم نیست سخت باشد.",
      "hero-lede": "راهنمایی کاربردی و مبتنی بر پژوهش برای پدر و مادرها، از تولد تا ۱۸ سالگی، هر وقت که لازم داشته باشید.",
      "hero-ask-btn": "اولین سؤالتان را بپرسید 👇",
      "practice-btn": "یک گفت‌وگوی سخت با فرزندتان را تمرین کنید، پیش از گفت‌وگوی واقعی",
      "practice-btn-desc": "چت‌بات نقش کودک شما را بازی می‌کند. پیش از گفت‌وگوی واقعی، تمرین می‌کنید چه بگویید. در پایان، بازخورد مهربانانه، امتیاز و جمله‌های بهتر برای امتحان کردن می‌گیرید.",
      "hero-explore-btn": "۲۲۸ سؤال واقعی پدر و مادرها و پاسخ‌هایشان را ببینید",
      "hero-try-label": "سؤال خود را بپرسید", "hero-try-send-btn": "بپرس",
      "hero-beta-label": "اپلیکیشن کاملی را می‌خواهید که خانوادهٔ شما را به خاطر بسپارد؟ به نسخهٔ آزمایشی رایگان بپیوندید.",
      "hero-cta-btn": "دسترسی به نسخهٔ آزمایشی",
      "hero-signup-note": "در دورهٔ آزمایشی رایگان است. وقتی نوبت شما شد فقط یک ایمیل می‌فرستیم. بدون هرزنامه، هر وقت خواستید لغو کنید.",
      "try-eyebrow": "همین حالا امتحان کنید", "try-heading": "دربارهٔ فرزندتان بپرسید",
      "try-subheading": "بگویید چه اتفاقی می‌افتد. سن کودکتان را پایین انتخاب کنید یا فقط به آن اشاره کنید. گام‌های آرام و عملی و جمله‌های دقیقی که می‌توانید بگویید دریافت می‌کنید.",
      "try-scope-note": "این سایت فقط برای سؤال‌های تربیتیه. سؤال‌های مربوط به سلامتی، خواب، رشد، اضطراب، اختلال‌های روانی یا پرخاشگری شدید مال دکتر بچه‌تونه. در شرایط بحرانی، به ۹۸۸ زنگ بزنید یا پیام بدید، یا به ۹۱۱ زنگ بزنید.",
      "try-age-label": "سن کودک (اختیاری)", "try-age-none": "انتخاب نشده", "try-age-under1": "کمتر از ۱", "try-age-hint": "روی همین دستگاه ذخیره می‌شود و برای همه پاسخ‌ها به کار می‌رود.",
      "try-send-btn": "بپرس",
      "try-note": "لطفاً نام یا اطلاعاتی که خانوادهٔ شما را مشخص می‌کند ننویسید. سؤال‌هایی که اینجا پرسیده می‌شوند ذخیره می‌شوند تا تیم ما بتواند پاسخ‌ها را بهتر کند. این یک راهنمایی آموزشی ساخته‌شده با هوش مصنوعی است، نه توصیهٔ پزشکی یا روان‌شناختی. در شرایط اضطراری با ۹۱۱ یا شمارهٔ اورژانس محل خود تماس بگیرید.",
      "crisis-988": "در آمریکا، اگر فرزندتان یا خودتان در بحران هستید یا به خودکشی فکر می‌کنید، در هر ساعت از شبانه‌روز با ۹۸۸ (خط ملی پیشگیری از خودکشی و بحران) تماس بگیرید یا پیامک بفرستید.",
      "mic-label": "سؤالتان را بگویید",
      "mic-label-answer": "پاسختان را بگویید",
      "mic-hint": "🎤 به ۱۰ زبان بنویسید یا صحبت کنید.",
      "keep-going-heading": "هر کودکی متفاوت است. گفت‌وگو را ادامه دهید.",
      "keep-going-body": "اگر اولین پیشنهاد جواب نداد، برگردید و بگویید چه شد. با هم می‌توانیم راه‌های دیگری برای درک و حمایت از فرزندتان پیدا کنیم.",
      "keep-going-cta-ai": "ادامه با چت‌بات فرزندپروری هوش مصنوعی ما",
      "keep-going-ai-note": "شما با یک هوش مصنوعی گفت‌وگو می‌کنید، نه با یک متخصص انسانی. این جایگزین پزشک فرزندتان، روان‌شناس یا متخصص واجد شرایط دیگری نیست.",
      "understand-eyebrow": "فرزندتان را درک کنید",
      "understand-heading": "درک کنید فرزندتان ممکن است به چه فکر کند و چه احساسی داشته باشد",
      "understand-intro": "بررسی کنید فرزندتان ممکن است به چه فکر کند، چه احساسی داشته باشد و به چه نیاز داشته باشد. چت‌بات ما بر پایهٔ پژوهش‌های رشد کودک و روان‌شناسی به شما کمک می‌کند رفتار فرزندتان را بهتر درک کنید و با درک، صبر و عشق پاسخ دهید.",
      "understand-intro-note": "این‌ها احتمالاتی مبتنی بر پژوهش هستند، نه تشخیص روان‌شناختی.",
      "understand-subheading": "بنویسید فرزندتان چه کرد یا چه گفت و چند سال دارد. چت‌بات فرزندپروری هوش مصنوعی ما به شما کمک می‌کند این‌ها را بررسی کنید:",
      "understand-1": "فرزندتان ممکن است به چه فکر کند", "understand-2": "فرزندتان ممکن است چه احساسی داشته باشد",
      "understand-3": "فرزندتان ممکن است به چه نیاز داشته باشد", "understand-4": "شما چه کاری می‌توانید بکنید", "understand-5": "شما چه می‌توانید بگویید",
      "understand-note": "این‌ها توضیح‌های احتمالی بر اساس رشد کودک هستند، نه تشخیص و نه پاسخ قطعی. شما فرزندتان را بهتر از همه می‌شناسید.",
      "understand-btn": "فرزندم را درک کنم",
      "library-heading-356": "۲۲۸ سؤال واقعی پدر و مادرها. پاسخ‌های کاربردی و مبتنی بر پژوهش.",
      "library-subheading-356": "نمی‌خواهید از چت‌بات استفاده کنید؟ لازم نیست. بر اساس موضوع مرور کنید یا در میان ۱۶۴ پاسخ آماده جست‌وجو کنید. جست‌وجوی شما روی دستگاه خودتان می‌ماند. (پاسخ‌ها به زبان انگلیسی هستند.)",
      _phHero: "سؤال خود را بپرسید…", _phTry: "سؤال خود را بپرسید…",
      _notice: "این بخش از صفحه ترجمه شده است. چت‌بات به فارسی پاسخ می‌دهد. برخی بخش‌های پایین‌تر و کتابخانهٔ سؤال‌ها هنوز به انگلیسی هستند."
    },
    ar: {
      "no-signup": "✓ بدون تسجيل. لا حاجة إلى بريد إلكتروني.",
      _name: "Arabic",
      "nav-chess-link": "العب الشطرنج", "nav-login-link": "دخول التطبيق", "nav-cta": "احصل على التطبيق مجانًا",
      "hero-eyebrow": "جديد",
      "hero-headline-plain": "اعرف ماذا تقول، وكيف تقوله", "hero-headline-accent": "ومتى تقوله.",
      "hero-trust-line": "📚 تُكتب إجاباتنا أولاً من مصادر موثّقة، مثل منظمة الصحة العالمية ومراكز CDC والأكاديمية الأمريكية لطب الأطفال، وتعرض المصادر لتتحقق منها بنفسك.",
      "voice-talk-btn": "تحدّث مع روبوت المحادثة بصوت عالٍ",
      "voice-practice-btn": "تدرّب بصوت عالٍ",
      "hero-hook": "التربية صعبة. لكن إيجاد الكلمات المناسبة لا يجب أن يكون صعبًا.",
      "hero-lede": "احصل على إرشادات عملية للوالدين قائمة على الأبحاث، من الولادة حتى سن 18، متى احتجت إليها.",
      "hero-ask-btn": "اطرح سؤالك الأول 👇",
      "practice-btn": "تدرّب على حديث صعب مع طفلك، قبل الحديث الحقيقي",
      "practice-btn-desc": "يقوم الروبوت بدور طفلك. تتدرّب على ما ستقوله قبل الحديث الحقيقي. في النهاية تحصل على ملاحظات لطيفة ودرجة وكلمات أفضل لتجربتها.",
      "hero-explore-btn": "استكشف 192 سؤالًا حقيقيًا من الآباء والأمهات مع إجاباتها",
      "hero-try-label": "اطرح سؤالك", "hero-try-send-btn": "اسأل",
      "hero-beta-label": "هل تريد التطبيق الكامل الذي يتذكر عائلتك؟ انضم إلى النسخة التجريبية المجانية.",
      "hero-cta-btn": "انضم إلى النسخة التجريبية",
      "hero-signup-note": "مجاني خلال الفترة التجريبية. رسالة بريد واحدة فقط عندما يحين دورك. لا رسائل مزعجة، ويمكنك إلغاء الاشتراك في أي وقت.",
      "try-eyebrow": "جرّبه الآن", "try-heading": "اسأل عن طفلك",
      "try-subheading": "صِف ما يحدث. اختر عمر طفلك في الأسفل أو اذكره فقط. ستحصل على خطوات هادئة وعملية والكلمات المناسبة لتقولها.",
      "try-scope-note": "هذا الموقع مخصص لأسئلة التربية فقط. الأسئلة المتعلقة بالصحة أو النوم أو النمو أو القلق أو الاضطرابات النفسية أو العدوانية الشديدة من اختصاص طبيب طفلك. في الأزمات، اتصل أو أرسل رسالة إلى 988، أو اتصل بالرقم 911.",
      "try-age-label": "عمر طفلك (اختياري)", "try-age-none": "غير محدد", "try-age-under1": "أقل من سنة", "try-age-hint": "يُحفظ على هذا الجهاز ويُستخدم في كل إجابة.",
      "try-send-btn": "اسأل",
      "try-note": "من فضلك لا تذكر أسماء أو تفاصيل أخرى تكشف هوية عائلتك. تُحفظ الأسئلة المطروحة هنا حتى يتمكن فريقنا من تحسين الإجابات. هذه إرشادات تعليمية من إنتاج الذكاء الاصطناعي، وليست نصيحة طبية أو نفسية. في حالات الطوارئ، اتصل بالرقم 911 أو برقم الطوارئ المحلي.",
      "crisis-988": "في الولايات المتحدة، إذا كان طفلك أو كنت أنت في أزمة أو تفكر في الانتحار، اتصل أو أرسل رسالة نصية إلى 988 (خط المساعدة في حالات الانتحار والأزمات)، في أي وقت ليلًا أو نهارًا.",
      "mic-label": "قل سؤالك",
      "mic-label-answer": "قل إجابتك",
      "mic-hint": "🎤 اكتب أو تحدّث بعشر لغات.",
      "keep-going-heading": "كل طفل مختلف. واصِل الحديث.",
      "keep-going-body": "إذا لم ينجح الاقتراح الأول، عُد وأخبرنا بما حدث. معًا يمكننا استكشاف طرق مختلفة لفهم طفلك ودعمه.",
      "keep-going-cta-ai": "تابع مع روبوت المحادثة التربوي بالذكاء الاصطناعي",
      "keep-going-ai-note": "أنت تتحدث مع ذكاء اصطناعي، وليس مع مختص بشري. وهو لا يغني عن طبيب طفلك أو الأخصائي النفسي أو أي مختص مؤهل آخر.",
      "understand-eyebrow": "افهم طفلك",
      "understand-heading": "افهم ما قد يفكر فيه طفلك وما قد يشعر به",
      "understand-intro": "استكشف ما قد يفكر فيه طفلك وما قد يشعر به وما قد يحتاج إليه. يستند روبوت المحادثة لدينا إلى أبحاث نمو الطفل وعلم النفس لمساعدتك على فهم سلوك طفلك بشكل أفضل والتعامل معه بتفهّم وصبر وحب.",
      "understand-intro-note": "هذه احتمالات قائمة على الأبحاث، وليست تشخيصات نفسية.",
      "understand-subheading": "صِف ما فعله طفلك أو قاله، واذكر عمره. يساعدك روبوت المحادثة التربوي على استكشاف:",
      "understand-1": "ما قد يفكر فيه طفلك", "understand-2": "ما قد يشعر به طفلك",
      "understand-3": "ما قد يحتاج إليه طفلك", "understand-4": "ما يمكنك فعله", "understand-5": "ما يمكنك قوله",
      "understand-note": "هذه تفسيرات محتملة قائمة على نمو الطفل، وليست تشخيصًا ولا إجابة قاطعة. أنت أعرف الناس بطفلك.",
      "understand-btn": "افهم طفلي",
      "library-heading-356": "192 سؤالًا حقيقيًا من الآباء والأمهات. إجابات عملية قائمة على الأبحاث.",
      "library-subheading-356": "لا تريد استخدام روبوت المحادثة؟ لا بأس. تصفّح حسب الفئة أو ابحث في 164 إجابة جاهزة. يبقى بحثك على جهازك. (الإجابات باللغة الإنجليزية.)",
      _phHero: "اطرح سؤالك…", _phTry: "اطرح سؤالك…",
      _notice: "هذا الجزء من الصفحة مترجم. سيجيبك روبوت المحادثة بالعربية. بعض الأقسام في الأسفل ومكتبة الأسئلة ما زالت بالإنجليزية."
    },
    zh: {
      "no-signup": "✓ 无需注册，无需电子邮件地址。",
      _name: "Simplified Chinese",
      "nav-chess-link": "下国际象棋", "nav-login-link": "应用登录", "nav-cta": "免费获取应用",
      "hero-eyebrow": "全新",
      "hero-headline-plain": "知道该说什么、怎么说，", "hero-headline-accent": "以及什么时候说。",
      "hero-trust-line": "📚 我们的回答先依据经过核实的来源撰写，例如世界卫生组织、美国疾控中心和美国儿科学会，并列出来源供您查证。",
      "voice-talk-btn": "和聊天机器人语音对话",
      "voice-practice-btn": "大声练习",
      "hero-hook": "养育孩子很难。找到合适的话不必那么难。",
      "hero-lede": "从出生到18岁，随时获得基于研究的实用育儿指导。",
      "hero-ask-btn": "提出你的第一个问题 👇",
      "practice-btn": "在真正开口之前，先和孩子练习一次艰难的谈话",
      "practice-btn-desc": "聊天机器人扮演你的孩子。你在真正谈话前先练习要说的话。最后，你会得到温和的反馈、评分和更好的说法。",
      "hero-explore-btn": "浏览192个真实的家长问题与解答",
      "hero-try-label": "请输入您的问题", "hero-try-send-btn": "提问",
      "hero-beta-label": "想要能记住您家庭情况的完整应用？免费加入测试。",
      "hero-cta-btn": "申请测试资格",
      "hero-signup-note": "测试期间免费。轮到您时只发一封邮件。不发垃圾邮件，随时可以退订。",
      "try-eyebrow": "立即试用", "try-heading": "询问关于您孩子的问题",
      "try-subheading": "描述发生了什么。在下方选择孩子的年龄，或直接提到即可。你会得到平和、实用的步骤，以及可以直接说的话。",
      "try-scope-note": "本网站只回答育儿问题。有关健康、睡眠、发育、焦虑、心理健康问题或严重攻击行为的问题，请咨询孩子的医生。遇到危机时，请拨打或发短信至 988，或拨打 911。",
      "try-age-label": "孩子的年龄（可选）", "try-age-none": "未选择", "try-age-under1": "不到1岁", "try-age-hint": "保存在此设备上，每次回答都会使用。",
      "try-send-btn": "提问",
      "try-note": "请不要填写姓名或其他能识别您家庭的信息。在这里提出的问题会被保存，以便我们的团队改进回答。这是由人工智能生成的教育性指导，不是医疗或心理建议。如遇紧急情况，请拨打911或当地的紧急电话。",
      "crisis-988": "在美国，如果您的孩子或您自己正处于危机中或有自杀念头，请随时拨打或发短信至988（自杀与危机生命线），全天候服务。",
      "mic-label": "说出您的问题",
      "mic-label-answer": "说出您的回答",
      "mic-hint": "🎤 用10种语言输入或说话。",
      "keep-going-heading": "每个孩子都不一样。让我们继续聊下去。",
      "keep-going-body": "如果第一个建议不管用，请回来告诉我们发生了什么。我们可以一起探索不同的方法来理解和支持您的孩子。",
      "keep-going-cta-ai": "继续使用我们的AI育儿聊天机器人",
      "keep-going-ai-note": "您是在与人工智能对话，而不是与真人专业人士对话。它不能代替孩子的医生、心理学家或其他合格的专业人士。",
      "understand-eyebrow": "理解您的孩子",
      "understand-heading": "理解孩子可能在想什么、有什么感受",
      "understand-intro": "探索孩子可能在想什么、有什么感受、需要什么。我们的聊天机器人借鉴儿童发展和心理学研究，帮助您更好地理解孩子的行为，并以理解、耐心和爱来回应。",
      "understand-intro-note": "这些是基于研究的可能性，不是心理诊断。",
      "understand-subheading": "描述孩子做了什么或说了什么，以及孩子的年龄。我们的AI育儿聊天机器人会帮助您探索：",
      "understand-1": "孩子可能在想什么", "understand-2": "孩子可能有什么感受",
      "understand-3": "孩子可能需要什么", "understand-4": "您可以做什么", "understand-5": "您可以说什么",
      "understand-note": "这些是基于儿童发展的可能解释，不是诊断，也不是确定的答案。您才是最了解孩子的人。",
      "understand-btn": "理解我的孩子",
      "library-heading-356": "192个真实的家长问题。基于研究的实用解答。",
      "library-subheading-356": "不想使用聊天机器人？没关系。可以按类别浏览，或在164个现成解答中搜索。您的搜索只保留在您的设备上。（解答为英文。）",
      _phHero: "请输入您的问题…", _phTry: "请输入您的问题…",
      _notice: "页面的这一部分已翻译。聊天机器人会用中文回答您。下方的部分内容和问题库仍为英文。"
    },
    hi: {
      "no-signup": "✓ कोई साइन-अप नहीं। ईमेल पते की ज़रूरत नहीं।",
      _name: "Hindi",
      "nav-chess-link": "शतरंज खेलें", "nav-login-link": "ऐप लॉग इन", "nav-cta": "मुफ़्त ऐप पाएँ",
      "hero-eyebrow": "नया",
      "hero-headline-plain": "जानिए क्या कहना है, कैसे कहना है", "hero-headline-accent": "और कब कहना है।",
      "hero-trust-line": "📚 हमारे जवाब पहले जाँचे गए स्रोतों से लिखे जाते हैं, जैसे विश्व स्वास्थ्य संगठन, CDC और अमेरिकन एकेडमी ऑफ़ पीडियाट्रिक्स, और स्रोत दिखाए जाते हैं ताकि आप जाँच सकें।",
      "voice-talk-btn": "चैटबॉट से बोलकर बात करें",
      "voice-practice-btn": "बोलकर अभ्यास करें",
      "hero-hook": "पालन-पोषण मुश्किल है। सही शब्द ढूँढना मुश्किल नहीं होना चाहिए।",
      "hero-lede": "जन्म से 18 साल तक, जब भी ज़रूरत हो, शोध पर आधारित व्यावहारिक पेरेंटिंग मार्गदर्शन पाएँ।",
      "hero-ask-btn": "अपना पहला सवाल पूछें 👇",
      "practice-btn": "असली बातचीत से पहले, अपने बच्चे के साथ एक मुश्किल बातचीत का अभ्यास करें",
      "practice-btn-desc": "चैटबॉट आपके बच्चे की भूमिका निभाता है। असली बातचीत से पहले आप अभ्यास करते हैं कि क्या कहना है। अंत में आपको प्यार भरी प्रतिक्रिया, एक स्कोर और आज़माने के लिए बेहतर शब्द मिलते हैं।",
      "hero-explore-btn": "माता-पिता के 192 असली सवाल और जवाब देखें",
      "hero-try-label": "अपना सवाल पूछें", "hero-try-send-btn": "पूछें",
      "hero-beta-label": "क्या आप पूरा ऐप चाहते हैं जो आपके परिवार को याद रखे? मुफ़्त बीटा में शामिल हों।",
      "hero-cta-btn": "बीटा में शामिल हों",
      "hero-signup-note": "बीटा के दौरान मुफ़्त। आपकी बारी आने पर सिर्फ़ एक ईमेल। कोई स्पैम नहीं, कभी भी सदस्यता छोड़ें।",
      "try-eyebrow": "अभी आज़माएँ", "try-heading": "अपने बच्चे के बारे में पूछें",
      "try-subheading": "बताइए क्या हो रहा है। नीचे अपने बच्चे की उम्र चुनें, या बस उसका ज़िक्र कर दें। आपको शांत, व्यावहारिक कदम और कहने के लिए सटीक शब्द मिलेंगे।",
      "try-scope-note": "यह साइट केवल पालन-पोषण से जुड़े सवालों के लिए है। स्वास्थ्य, नींद, विकास, चिंता, मानसिक स्वास्थ्य की स्थितियों या गंभीर आक्रामकता से जुड़े सवाल आपके बच्चे के डॉक्टर के लिए हैं। संकट में 988 पर कॉल या मैसेज करें, या 911 पर फ़ोन करें।",
      "try-age-label": "बच्चे की उम्र (वैकल्पिक)", "try-age-none": "नहीं चुनी", "try-age-under1": "1 से कम", "try-age-hint": "इसी डिवाइस पर सेव होती है और हर जवाब में इस्तेमाल होती है।",
      "try-send-btn": "पूछें",
      "try-note": "कृपया नाम या ऐसी कोई जानकारी न लिखें जिससे आपके परिवार की पहचान हो। यहाँ पूछे गए सवाल सहेजे जाते हैं ताकि हमारी टीम जवाब बेहतर बना सके। यह AI द्वारा बनाया गया शैक्षिक मार्गदर्शन है, चिकित्सा या मनोवैज्ञानिक सलाह नहीं। आपात स्थिति में 911 या अपने स्थानीय आपातकालीन नंबर पर कॉल करें।",
      "crisis-988": "अमेरिका में, अगर आपका बच्चा या आप संकट में हैं या आत्महत्या के बारे में सोच रहे हैं, तो दिन हो या रात, किसी भी समय 988 (Suicide and Crisis Lifeline) पर कॉल या टेक्स्ट करें।",
      "mic-label": "अपना सवाल बोलें",
      "mic-label-answer": "अपना जवाब बोलें",
      "mic-hint": "🎤 10 भाषाओं में लिखें या बोलें।",
      "keep-going-heading": "हर बच्चा अलग होता है। बातचीत जारी रखें।",
      "keep-going-body": "अगर पहला सुझाव काम न करे, तो वापस आकर बताइए कि क्या हुआ। साथ मिलकर हम आपके बच्चे को समझने और सहारा देने के अलग-अलग तरीके खोज सकते हैं।",
      "keep-going-cta-ai": "हमारे AI पेरेंटिंग चैटबॉट के साथ आगे बढ़ें",
      "keep-going-ai-note": "आप एक AI से बात कर रहे हैं, किसी इंसानी विशेषज्ञ से नहीं। यह आपके बच्चे के डॉक्टर, मनोवैज्ञानिक या किसी अन्य योग्य विशेषज्ञ की जगह नहीं लेता।",
      "understand-eyebrow": "अपने बच्चे को समझें",
      "understand-heading": "समझें कि आपका बच्चा क्या सोच और महसूस कर रहा हो सकता है",
      "understand-intro": "जानिए आपका बच्चा क्या सोच रहा, महसूस कर रहा और किस चीज़ की ज़रूरत महसूस कर रहा हो सकता है। हमारा चैटबॉट बाल विकास और मनोविज्ञान के शोध पर आधारित है, ताकि आप अपने बच्चे के व्यवहार को बेहतर समझ सकें और समझदारी, धैर्य और प्यार से जवाब दे सकें।",
      "understand-intro-note": "ये शोध पर आधारित संभावनाएँ हैं, मनोवैज्ञानिक निदान नहीं।",
      "understand-subheading": "बताइए आपके बच्चे ने क्या किया या कहा, और उसकी उम्र क्या है। हमारा AI पेरेंटिंग चैटबॉट आपको यह समझने में मदद करता है:",
      "understand-1": "आपका बच्चा क्या सोच रहा हो सकता है", "understand-2": "आपका बच्चा क्या महसूस कर रहा हो सकता है",
      "understand-3": "आपके बच्चे को किस चीज़ की ज़रूरत हो सकती है", "understand-4": "आप क्या कर सकते हैं", "understand-5": "आप क्या कह सकते हैं",
      "understand-note": "ये बाल विकास पर आधारित संभावित कारण हैं, कोई निदान या पक्का जवाब नहीं। अपने बच्चे को आप सबसे अच्छी तरह जानते हैं।",
      "understand-btn": "मेरे बच्चे को समझें",
      "library-heading-356": "माता-पिता के 192 असली सवाल। शोध पर आधारित व्यावहारिक जवाब।",
      "library-subheading-356": "चैटबॉट इस्तेमाल नहीं करना चाहते? कोई बात नहीं। श्रेणी के अनुसार देखें या 164 तैयार जवाबों में खोजें। आपकी खोज आपके डिवाइस पर ही रहती है। (जवाब अंग्रेज़ी में हैं।)",
      _phHero: "अपना सवाल पूछें…", _phTry: "अपना सवाल पूछें…",
      _notice: "पेज का यह हिस्सा अनुवादित है। चैटबॉट आपको हिंदी में जवाब देगा। नीचे के कुछ हिस्से और सवालों की लाइब्रेरी अभी अंग्रेज़ी में हैं।"
    },
    ru: {
      "no-signup": "✓ Без регистрации. Адрес электронной почты не нужен.",
      _name: "Russian",
      "nav-chess-link": "Играть в шахматы", "nav-login-link": "Вход в приложение", "nav-cta": "Получить бесплатное приложение",
      "hero-eyebrow": "Новое",
      "hero-headline-plain": "Знайте, что сказать, как сказать", "hero-headline-accent": "и когда сказать.",
      "hero-trust-line": "📚 Наши ответы сначала пишутся по проверенным источникам, таким как ВОЗ, CDC и Американская академия педиатрии, и показывают их, чтобы вы могли проверить.",
      "voice-talk-btn": "Поговорить с чат-ботом вслух",
      "voice-practice-btn": "Репетировать вслух",
      "hero-hook": "Быть родителем трудно. Найти нужные слова — нет.",
      "hero-lede": "Практические советы для родителей, основанные на исследованиях, от рождения до 18 лет, когда они вам нужны.",
      "hero-ask-btn": "Задайте первый вопрос 👇",
      "practice-btn": "Отрепетируйте трудный разговор с ребёнком до настоящего",
      "practice-btn-desc": "Чат-бот играет роль вашего ребёнка. Вы заранее репетируете, что сказать перед настоящим разговором. В конце вы получите доброжелательный отзыв, оценку и более удачные слова.",
      "hero-explore-btn": "192 реальных вопросов родителей с ответами",
      "hero-try-label": "Задайте свой вопрос", "hero-try-send-btn": "Спросить",
      "hero-beta-label": "Хотите полное приложение, которое помнит вашу семью? Присоединяйтесь к бесплатной бета-версии.",
      "hero-cta-btn": "Получить доступ",
      "hero-signup-note": "Бесплатно во время бета-тестирования. Одно письмо, когда подойдёт ваша очередь. Без спама, отписаться можно в любой момент.",
      "try-eyebrow": "Попробуйте сейчас", "try-heading": "Спросите о своём ребёнке",
      "try-subheading": "Опишите, что происходит. Выберите возраст ребёнка ниже или просто упомяните его. Вы получите спокойные практичные шаги и точные слова, которые можно сказать.",
      "try-scope-note": "Этот сайт только для вопросов воспитания. Вопросы о здоровье, сне, развитии, тревожности, психических расстройствах или сильной агрессии — для врача вашего ребёнка. В кризисной ситуации позвоните или напишите на 988 или звоните 911.",
      "try-age-label": "Возраст ребёнка (необязательно)", "try-age-none": "Не указан", "try-age-under1": "До 1 года", "try-age-hint": "Сохраняется на этом устройстве и учитывается в каждом ответе.",
      "try-send-btn": "Спросить",
      "try-note": "Пожалуйста, не указывайте имена и другие данные, по которым можно узнать вашу семью. Вопросы, заданные здесь, сохраняются, чтобы наша команда могла улучшать ответы. Это образовательные рекомендации, созданные ИИ, а не медицинская или психологическая консультация. В экстренной ситуации звоните 911 или по местному номеру экстренной помощи.",
      "crisis-988": "В США, если ваш ребёнок или вы находитесь в кризисе или думаете о самоубийстве, звоните или пишите на 988 (Suicide and Crisis Lifeline) в любое время дня и ночи.",
      "mic-label": "Скажите вопрос",
      "mic-label-answer": "Скажите ответ",
      "mic-hint": "🎤 Пишите или говорите на 10 языках.",
      "keep-going-heading": "Каждый ребёнок особенный. Продолжим разговор.",
      "keep-going-body": "Если первый совет не сработал, вернитесь и расскажите, что произошло. Вместе мы можем найти другие способы понять и поддержать вашего ребёнка.",
      "keep-going-cta-ai": "Продолжить с нашим ИИ-чат-ботом для родителей",
      "keep-going-ai-note": "Вы общаетесь с ИИ, а не с живым специалистом. Он не заменяет врача вашего ребёнка, психолога или другого квалифицированного специалиста.",
      "understand-eyebrow": "Поймите своего ребёнка",
      "understand-heading": "Поймите, что ваш ребёнок может думать и чувствовать",
      "understand-intro": "Узнайте, что ваш ребёнок может думать, чувствовать и в чём он может нуждаться. Наш чат-бот опирается на исследования детского развития и психологии, чтобы помочь вам лучше понять поведение ребёнка и отвечать с пониманием, терпением и любовью.",
      "understand-intro-note": "Это возможные объяснения, основанные на исследованиях, а не психологические диагнозы.",
      "understand-subheading": "Опишите, что ребёнок сделал или сказал, и укажите его возраст. Наш ИИ-чат-бот для родителей поможет разобраться:",
      "understand-1": "Что ваш ребёнок может думать", "understand-2": "Что ваш ребёнок может чувствовать",
      "understand-3": "Что может быть нужно вашему ребёнку", "understand-4": "Что вы можете сделать", "understand-5": "Что вы можете сказать",
      "understand-note": "Это возможные объяснения, основанные на знаниях о развитии детей, а не диагноз и не окончательный ответ. Лучше всех своего ребёнка знаете вы.",
      "understand-btn": "Понять моего ребёнка",
      "library-heading-356": "192 реальных вопросов родителей. Практические ответы, основанные на исследованиях.",
      "library-subheading-356": "Не хотите пользоваться чат-ботом? Не нужно. Выберите категорию или ищите среди 164 готовых ответов. Ваш поиск остаётся на вашем устройстве. (Ответы на английском языке.)",
      _phHero: "Задайте свой вопрос…", _phTry: "Задайте свой вопрос…",
      _notice: "Эта часть страницы переведена. Чат-бот ответит вам по-русски. Некоторые разделы ниже и библиотека вопросов пока на английском."
    },
    tr: {
      "no-signup": "✓ Kayıt yok. E-posta adresi gerekmez.",
      _name: "Turkish",
      "nav-chess-link": "Satranç oyna", "nav-login-link": "Uygulama girişi", "nav-cta": "Ücretsiz uygulamayı edinin",
      "hero-eyebrow": "Yeni",
      "hero-headline-plain": "Ne diyeceğinizi, nasıl diyeceğinizi", "hero-headline-accent": "ve ne zaman diyeceğinizi bilin.",
      "hero-trust-line": "📚 Yanıtlarımız önce Dünya Sağlık Örgütü, CDC ve Amerikan Pediatri Akademisi gibi doğrulanmış kaynaklardan yazılır ve kontrol edebilmeniz için kaynakları gösterir.",
      "voice-talk-btn": "Sohbet botuyla sesli konuşun",
      "voice-practice-btn": "Sesli prova edin",
      "hero-hook": "Ebeveynlik zordur. Doğru kelimeleri bulmak zor olmak zorunda değil.",
      "hero-lede": "Doğumdan 18 yaşına kadar, ihtiyaç duyduğunuz her an araştırmaya dayalı, pratik ebeveynlik rehberliği alın.",
      "hero-ask-btn": "İlk sorunuzu sorun 👇",
      "practice-btn": "Gerçek konuşmadan önce çocuğunuzla zor bir konuşmayı prova edin",
      "practice-btn-desc": "Sohbet botu çocuğunuz gibi davranır. Gerçek konuşmadan önce ne diyeceğinizi prova edersiniz. Sonunda nazik geri bildirim, bir puan ve deneyebileceğiniz daha iyi sözler alırsınız.",
      "hero-explore-btn": "Ebeveynlerin 192 gerçek sorusunu ve yanıtlarını keşfedin",
      "hero-try-label": "Sorunuzu sorun", "hero-try-send-btn": "Sor",
      "hero-beta-label": "Ailenizi hatırlayan tam uygulamayı mı istiyorsunuz? Ücretsiz betaya katılın.",
      "hero-cta-btn": "Beta erişimi",
      "hero-signup-note": "Beta süresince ücretsiz. Sıranız geldiğinde tek bir e-posta. Spam yok, istediğiniz zaman abonelikten çıkın.",
      "try-eyebrow": "Hemen deneyin", "try-heading": "Çocuğunuz hakkında sorun",
      "try-subheading": "Neler olduğunu anlatın. Aşağıdan çocuğunuzun yaşını seçin ya da sadece belirtin. Sakin, pratik adımlar ve söyleyebileceğiniz sözler alacaksınız.",
      "try-scope-note": "Bu site yalnızca ebeveynlik soruları içindir. Sağlık, uyku, gelişim, kaygı, ruh sağlığı sorunları veya ciddi saldırganlıkla ilgili sorular çocuğunuzun doktorunun konusudur. Kriz durumunda 988'i arayın veya mesaj gönderin ya da 911'i arayın.",
      "try-age-label": "Çocuğunuzun yaşı (isteğe bağlı)", "try-age-none": "Seçilmedi", "try-age-under1": "1'den küçük", "try-age-hint": "Bu cihazda kaydedilir ve her yanıtta kullanılır.",
      "try-send-btn": "Sor",
      "try-note": "Lütfen ailenizi tanıtan isimler veya başka bilgiler yazmayın. Burada sorulan sorular, ekibimizin yanıtları geliştirebilmesi için kaydedilir. Bu, yapay zekâ tarafından oluşturulan eğitici bir rehberliktir; tıbbi veya psikolojik tavsiye değildir. Acil bir durumda 911'i veya yerel acil durum numaranızı arayın.",
      "crisis-988": "ABD'de, çocuğunuz ya da siz bir kriz yaşıyorsanız veya intiharı düşünüyorsanız, gece gündüz istediğiniz zaman 988'i (Suicide and Crisis Lifeline) arayın veya mesaj gönderin.",
      "mic-label": "Sorunuzu söyleyin",
      "mic-label-answer": "Cevabınızı söyleyin",
      "mic-hint": "🎤 10 dilde yazın ya da konuşun.",
      "keep-going-heading": "Her çocuk farklıdır. Sohbete devam edin.",
      "keep-going-body": "İlk öneri işe yaramazsa geri gelin ve ne olduğunu anlatın. Birlikte çocuğunuzu anlamanın ve desteklemenin farklı yollarını keşfedebiliriz.",
      "keep-going-cta-ai": "Yapay zekâ ebeveynlik sohbet botumuzla devam edin",
      "keep-going-ai-note": "Bir insan uzmanla değil, bir yapay zekâ ile konuşuyorsunuz. Çocuğunuzun doktorunun, bir psikoloğun veya başka bir yetkin uzmanın yerini tutmaz.",
      "understand-eyebrow": "Çocuğunuzu anlayın",
      "understand-heading": "Çocuğunuzun ne düşünüyor ve ne hissediyor olabileceğini anlayın",
      "understand-intro": "Çocuğunuzun ne düşünüyor, ne hissediyor ve neye ihtiyaç duyuyor olabileceğini keşfedin. Sohbet botumuz, çocuğunuzun davranışlarını daha iyi anlamanız ve anlayış, sabır ve sevgiyle karşılık verebilmeniz için çocuk gelişimi ve psikoloji araştırmalarından yararlanır.",
      "understand-intro-note": "Bunlar araştırmaya dayalı olasılıklardır, psikolojik teşhis değildir.",
      "understand-subheading": "Çocuğunuzun ne yaptığını ya da ne söylediğini ve yaşını yazın. Yapay zekâ ebeveynlik sohbet botumuz şunları keşfetmenize yardımcı olur:",
      "understand-1": "Çocuğunuz ne düşünüyor olabilir", "understand-2": "Çocuğunuz ne hissediyor olabilir",
      "understand-3": "Çocuğunuzun neye ihtiyacı olabilir", "understand-4": "Siz ne yapabilirsiniz", "understand-5": "Siz ne söyleyebilirsiniz",
      "understand-note": "Bunlar çocuk gelişimine dayalı olası açıklamalardır; teşhis ya da kesin bir yanıt değildir. Çocuğunuzu en iyi siz tanırsınız.",
      "understand-btn": "Çocuğumu anlamak istiyorum",
      "library-heading-356": "Ebeveynlerin 192 gerçek sorusu. Araştırmaya dayalı, pratik yanıtlar.",
      "library-subheading-356": "Sohbet botunu kullanmak istemiyor musunuz? Gerek yok. Kategorilere göz atın veya 164 hazır yanıt arasında arama yapın. Aramanız cihazınızda kalır. (Yanıtlar İngilizcedir.)",
      _phHero: "Sorunuzu sorun…", _phTry: "Sorunuzu sorun…",
      _notice: "Sayfanın bu bölümü çevrildi. Sohbet botu size Türkçe yanıt verecek. Aşağıdaki bazı bölümler ve soru kütüphanesi hâlâ İngilizce."
    }
  };

  var STORE_KEY = "pwl-landing-lang";
  var current = "en";
  var originals = {};   // data-editable id -> English text, captured on first switch
  var origPh = {};      // textarea id -> English placeholder

  function each(id, fn) {
    document.querySelectorAll('[data-editable="' + id + '"]').forEach(fn);
  }

  function apply(lang) {
    var dict = T[lang];
    var ids = Object.keys(T.es).filter(function (k) { return k.charAt(0) !== "_"; });
    ids.forEach(function (id) {
      each(id, function (el) {
        if (!(id in originals)) originals[id] = el.textContent;
        el.textContent = dict ? dict[id] : originals[id];
        if (dict && RTL[lang]) el.setAttribute("dir", "rtl"); else el.removeAttribute("dir");
        if (dict) el.setAttribute("lang", lang); else el.removeAttribute("lang");
      });
    });
    [["hero-try-text", "_phHero"], ["try-text", "_phTry"]].forEach(function (p) {
      var ta = document.getElementById(p[0]);
      if (!ta) return;
      if (!(p[0] in origPh)) origPh[p[0]] = ta.getAttribute("placeholder");
      ta.setAttribute("placeholder", dict ? dict[p[1]] : origPh[p[0]]);
      ta.classList.toggle("ph-rtl", !!(dict && RTL[lang]));
    });
    var notice = document.getElementById("lang-notice");
    if (notice) {
      notice.hidden = !dict;
      notice.textContent = dict ? dict._notice : "";
      if (dict && RTL[lang]) notice.setAttribute("dir", "rtl"); else notice.removeAttribute("dir");
    }
    current = dict ? lang : "en";
    var sel = document.getElementById("lang-select");
    if (sel) sel.value = current;
    try { localStorage.setItem(STORE_KEY, current); } catch (e) { /* private mode */ }
  }

  // Used by landing-library.js: asks the chatbot to answer in the chosen
  // language. Empty for English.
  window.PWL_LANG_PREFIX = function () {
    return current !== "en" && T[current] ? "(Please reply in " + T[current]._name + ".) " : "";
  };

  function init() {
    var sel = document.getElementById("lang-select");
    if (!sel) return;
    LANGS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l[0];
      o.textContent = l[1];
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () {
      if (document.body.classList.contains("design-mode-active")) { sel.value = "en"; apply("en"); return; }
      apply(sel.value);
    });
    var saved = "en";
    try { saved = localStorage.getItem(STORE_KEY) || "en"; } catch (e) { /* private mode */ }
    // Give Design Mode's saved text a moment to load first, so going back to
    // English restores the admin's wording rather than the built-in one.
    if (saved !== "en" && T[saved]) setTimeout(function () { apply(saved); }, 600);
    else sel.value = "en";
    // Entering Design Mode switches the page back to English.
    new MutationObserver(function () {
      if (current !== "en" && document.body.classList.contains("design-mode-active")) apply("en");
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
