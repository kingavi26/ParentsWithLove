/* The words around a chatbot answer ("This answer is based on…", "Did this
   help?", "Share this answer"…) in the language of the answer itself, plus
   right-to-left layout for Persian and Arabic (Shahrokh, 27 Dec 2026).
   The answer's own text is never changed, and source titles and key points
   stay in English. English wording stays with the page that shows it. */
(function (root) {
  "use strict";

  var KEYS = ["based", "general", "all", "research", "ai", "help", "yes", "no", "thanks", "share", "copied", "thinking", "sorry", "wrong", "shareTitle", "shareMore", "copyPrompt",
    "Book", "University thesis", "Research study", "Clinical guideline", "Expert guidance for parents"];
  var ROWS = {
    fa: ["این جواب بر اساس راهنمایی‌های: ", "این جواب بر اساس پژوهش‌های عمومی رشد کودک است. ", "همهٔ منابع ما", "پژوهش‌های پشت این نوع راهنمایی:", "قدم‌ها و جمله‌های پیشنهادی را هوش مصنوعی ما با کمک منابعی مثل این‌ها نوشته است.", "این جواب کمک کرد؟", "بله، کمک کرد", "نه، کمک نکرد", "ممنون! نظر شما به بهتر شدن جواب‌ها کمک می‌کند.", "این جواب را بفرستید", "کپی شد! حالا آن را بفرستید", "در حال فکر کردن…", "ببخشید، الان نتوانستیم جواب بدهیم. لطفاً کمی بعد دوباره امتحان کنید.", "مشکلی پیش آمد. لطفاً دوباره امتحان کنید.", "یک سؤال دربارهٔ تربیت بچه: ", "بیشتر بخوانید و سؤال خودتان را بپرسید (رایگان):", "این متن را کپی کنید:", "کتاب", "پایان‌نامهٔ دانشگاهی", "پژوهش علمی", "دستورالعمل بالینی", "راهنمای متخصصان برای والدین"],
    ar: ["هذه الإجابة مبنية على إرشادات من: ", "هذه الإجابة مبنية على أبحاث عامة في نمو الطفل. ", "جميع مصادرنا", "الأبحاث وراء هذا النوع من النصائح:", "كتب الذكاء الاصطناعي لدينا الخطوات العملية والعبارات المقترحة، مسترشدًا بمصادر كهذه.", "هل ساعدتك هذه الإجابة؟", "نعم، ساعدتني", "لا، لم تساعدني", "شكرًا! هذا يساعدنا على تحسين الإجابات.", "شارك هذه الإجابة", "تم النسخ! الصقها للمشاركة", "جارٍ التفكير…", "عذرًا، لم نتمكن من الإجابة الآن. يرجى المحاولة مرة أخرى بعد قليل.", "حدث خطأ ما. يرجى المحاولة مرة أخرى.", "سؤال عن تربية الأطفال: ", "اقرأ المزيد واطرح سؤالك (مجانًا):", "انسخ هذا للمشاركة:", "كتاب", "أطروحة جامعية", "دراسة بحثية", "دليل إرشادي سريري", "إرشادات الخبراء للوالدين"],
    es: ["Esta respuesta se basa en la orientación de: ", "Esta respuesta se basa en investigaciones generales sobre el desarrollo infantil. ", "Ver todas nuestras fuentes", "Investigación detrás de este tipo de consejo:", "Nuestra IA escribió los pasos prácticos y las frases, guiada por fuentes como estas.", "¿Le ayudó esta respuesta?", "Sí, me ayudó", "No, no me ayudó", "¡Gracias! Esto nos ayuda a mejorar las respuestas.", "Compartir esta respuesta", "¡Copiado! Péguelo para compartir", "Pensando…", "Lo sentimos, no pudimos responder ahora. Inténtelo de nuevo en un rato.", "Algo salió mal. Inténtelo de nuevo.", "Una pregunta sobre crianza: ", "Lea más y haga su propia pregunta (gratis):", "Copie esto para compartir:", "Libro", "Tesis universitaria", "Estudio de investigación", "Guía clínica", "Orientación de expertos para padres"],
    fr: ["Cette réponse s'appuie sur les conseils de : ", "Cette réponse s'appuie sur la recherche générale en développement de l'enfant. ", "Voir toutes nos sources", "La recherche derrière ce type de conseil :", "Les étapes pratiques et les phrases ont été rédigées par notre IA, guidée par des sources comme celles-ci.", "Cette réponse vous a aidé ?", "Oui, cela m'a aidé", "Non, cela ne m'a pas aidé", "Merci ! Cela nous aide à améliorer les réponses.", "Partager cette réponse", "Copié ! Collez pour partager", "Réflexion en cours…", "Désolé, nous n'avons pas pu répondre pour le moment. Réessayez un peu plus tard.", "Une erreur s'est produite. Veuillez réessayer.", "Une question de parent : ", "En savoir plus et poser votre question (gratuit) :", "Copiez ceci pour partager :", "Livre", "Thèse universitaire", "Étude de recherche", "Recommandation clinique", "Conseils d'experts pour les parents"],
    pt: ["Esta resposta se baseia nas orientações de: ", "Esta resposta se baseia em pesquisas gerais sobre desenvolvimento infantil. ", "Ver todas as nossas fontes", "Pesquisas por trás deste tipo de conselho:", "Os passos práticos e as frases foram escritos pela nossa IA, orientada por fontes como estas.", "Esta resposta ajudou?", "Sim, ajudou", "Não, não ajudou", "Obrigado! Isso nos ajuda a melhorar as respostas.", "Compartilhar esta resposta", "Copiado! Cole para compartilhar", "Pensando…", "Desculpe, não conseguimos responder agora. Tente novamente daqui a pouco.", "Algo deu errado. Tente novamente.", "Uma pergunta sobre criação de filhos: ", "Leia mais e faça a sua pergunta (grátis):", "Copie isto para compartilhar:", "Livro", "Tese universitária", "Estudo de pesquisa", "Diretriz clínica", "Orientação de especialistas para pais"],
    zh: ["本回答参考了以下机构的指导：", "本回答基于儿童发展方面的一般研究。", "查看我们的全部来源", "这类建议背后的研究：", "具体步骤和建议用语由我们的人工智能撰写，并参考了此类来源。", "这个回答有帮助吗？", "有帮助", "没有帮助", "谢谢！这有助于我们改进回答。", "分享这个回答", "已复制！粘贴即可分享", "正在思考…", "抱歉，我们现在无法回答。请稍后再试。", "出了点问题，请重试。", "一个育儿问题：", "阅读更多并提出您的问题（免费）：", "复制以下内容以分享：", "书籍", "大学学位论文", "研究报告", "临床指南", "给家长的专家指导"],
    hi: ["यह जवाब इनके मार्गदर्शन पर आधारित है: ", "यह जवाब बाल विकास के सामान्य शोध पर आधारित है। ", "हमारे सभी स्रोत देखें", "इस तरह की सलाह के पीछे का शोध:", "व्यावहारिक कदम और कहने के वाक्य हमारे AI ने ऐसे स्रोतों की मदद से लिखे हैं।", "क्या इस जवाब से मदद मिली?", "हाँ, मदद मिली", "नहीं, मदद नहीं मिली", "धन्यवाद! इससे हमें जवाब बेहतर बनाने में मदद मिलती है।", "यह जवाब साझा करें", "कॉपी हो गया! साझा करने के लिए पेस्ट करें", "सोच रहे हैं…", "माफ़ कीजिए, अभी हम जवाब नहीं दे सके। कृपया थोड़ी देर बाद फिर कोशिश करें।", "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।", "परवरिश से जुड़ा एक सवाल: ", "और पढ़ें और अपना सवाल पूछें (मुफ़्त):", "साझा करने के लिए इसे कॉपी करें:", "किताब", "विश्वविद्यालय शोध-प्रबंध", "शोध अध्ययन", "चिकित्सा दिशानिर्देश", "माता-पिता के लिए विशेषज्ञ मार्गदर्शन"],
    ru: ["Этот ответ основан на рекомендациях: ", "Этот ответ основан на общих исследованиях развития детей. ", "Все наши источники", "Исследования, на которых основан такой совет:", "Практические шаги и фразы написал наш ИИ, опираясь на подобные источники.", "Этот ответ помог?", "Да, помог", "Нет, не помог", "Спасибо! Это помогает нам улучшать ответы.", "Поделиться ответом", "Скопировано! Вставьте, чтобы поделиться", "Думаю…", "Извините, сейчас мы не смогли ответить. Попробуйте ещё раз чуть позже.", "Что-то пошло не так. Попробуйте ещё раз.", "Вопрос о воспитании: ", "Узнайте больше и задайте свой вопрос (бесплатно):", "Скопируйте, чтобы поделиться:", "Книга", "Диссертация", "Научное исследование", "Клинические рекомендации", "Советы экспертов для родителей"],
    tr: ["Bu yanıt şu kurumların rehberliğine dayanıyor: ", "Bu yanıt genel çocuk gelişimi araştırmalarına dayanıyor. ", "Tüm kaynaklarımız", "Bu tür önerilerin arkasındaki araştırmalar:", "Pratik adımları ve söylenecek sözleri, bunun gibi kaynakların rehberliğinde yapay zekâmız yazdı.", "Bu yanıt yardımcı oldu mu?", "Evet, yardımcı oldu", "Hayır, yardımcı olmadı", "Teşekkürler! Bu, yanıtları geliştirmemize yardımcı oluyor.", "Bu yanıtı paylaş", "Kopyalandı! Paylaşmak için yapıştırın", "Düşünüyor…", "Üzgünüz, şu anda yanıt veremedik. Lütfen biraz sonra tekrar deneyin.", "Bir şeyler ters gitti. Lütfen tekrar deneyin.", "Çocuk yetiştirme sorusu: ", "Daha fazlasını okuyun ve kendi sorunuzu sorun (ücretsiz):", "Paylaşmak için bunu kopyalayın:", "Kitap", "Üniversite tezi", "Araştırma", "Klinik kılavuz", "Ebeveynler için uzman rehberliği"]
  };

  // Common little words, to tell the languages in Latin letters apart.
  var WORDS = {
    en: "the and to you your is are for with it that this can what when my he she do not",
    es: "el los las y que su sus con para por una es no puede cuando qué mi hijo hija niño lo del",
    fr: "le les et que vous votre vos avec pour une est pas quand dans des mon ma enfant il elle du je",
    pt: "o os as e que seu sua com para uma é não pode quando você seus meu minha filho filha criança do da em",
    tr: "ve bir bu için ile çok da de ne çocuk çocuğunuz siz sizi değil olarak daha ben benim gibi"
  };

  /** The language code of a piece of text. */
  function lang(text) {
    var t = String(text || "");
    var latin = (t.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
    function mostly(re) { var n = (t.match(re) || []).length; return n > 0 && n * 2 >= latin; }
    if (mostly(/[\u0600-\u06FF]/g)) return /[پچژگ\u06CC\u06A9]/.test(t) || !/[ةىأإ]|(^|\s)ال/.test(t) ? "fa" : "ar";
    if (mostly(/[\u4E00-\u9FFF]/g)) return "zh";
    if (mostly(/[\u0900-\u097F]/g)) return "hi";
    if (mostly(/[\u0400-\u04FF]/g)) return "ru";
    var words = t.toLowerCase().split(/[^a-z\u00C0-\u024F]+/), best = "en", top = 0;
    Object.keys(WORDS).forEach(function (l) {
      var list = " " + WORDS[l] + " ", n = 0;
      words.forEach(function (w) { if (w && list.indexOf(" " + w + " ") !== -1) n++; });
      if (l === "tr" && /[ğışİ]/.test(t)) n += 2;
      if (l === "es" && /[¿¡ñ]/.test(t)) n += 2;
      if (l === "pt" && /[ãõ]/.test(t)) n += 2;
      if (n > top) { top = n; best = l; }
    });
    return best;
  }

  function rtl(l) { return l === "fa" || l === "ar"; }

  /** The words for `key` in language `l`, or the page's own English. */
  function t(l, key, english) {
    var row = ROWS[l], i = KEYS.indexOf(key);
    return row && i !== -1 && row[i] ? row[i] : english;
  }

  // Phone numbers keep their order inside right-to-left text: without this,
  // 1-800-799-7233 is shown with its groups backwards.
  function phones(text) {
    return String(text).replace(/[\d\u06F0-\u06F9\u0660-\u0669]+(?:-[\d\u06F0-\u06F9\u0660-\u0669]+){2,}/g, function (n) { return "\u2066" + n + "\u2069"; });
  }

  var api = { lang: lang, rtl: rtl, t: t, phones: phones, KEYS: KEYS, ROWS: ROWS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PWL_ANSWER = api;
})(typeof window !== "undefined" ? window : this);
