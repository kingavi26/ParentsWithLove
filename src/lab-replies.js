// Fixed safety replies of the private chatbots in the site's 10 languages
// (Shahrokh, 31 Dec 2026: "the same ten languages as the main site").
// English and Persian stay in mind-chat.js and special-chat.js; this file
// holds the other eight and works out which language a message is in.
// AI-translated, not yet read by a native speaker of each language.

const NAMES = { "Persian (Farsi)": "fa", Spanish: "es", Arabic: "ar", French: "fr", "Brazilian Portuguese": "pt", Portuguese: "pt", "Simplified Chinese": "zh", Chinese: "zh", Hindi: "hi", Russian: "ru", Turkish: "tr", English: "en" };
const PREFIX = /^\(Please reply in ([^().]+(?:\([^()]*\))?)\.\)\s*/;
const stripPrefix = (t) => String(t || "").replace(PREFIX, "");
const WORDS = {
  es: /\b(el|la|los|que|qué|mi|me|no|estoy|tengo|quiero|puedo|cómo|como|muy|con|por|para|una?|es|está|siento|pero|cuando|ya|y|su|al|del|le|si|hijo|hija|esto|ahora)\b/g,
  pt: /\b(o|os|que|meu|minha|me|não|nao|estou|tenho|quero|posso|como|muito|com|por|para|uma?|é|está|sinto|mas|quando|já|eu|você|e|seu|sua|ao|do|da|se|filho|filha|isso|agora)\b/g,
  fr: /\b(le|la|les|que|mon|ma|mes|me|ne|pas|je|suis|veux|peux|comment|très|avec|pour|une?|est|sens|mais|quand|plus|et)\b|\bj'|\bn'/g,
  tr: /\b(bir|ve|ben|beni|bana|benim|çok|değil|istiyorum|istemiyorum|nasıl|için|ama|ne|var|yok|hissediyorum|artık|kendimi|eşim|veya|ya|da|de|hemen|birine|arayın|olduğunuzda|buradayım)\b/g,
  en: /\b(the|i|my|me|is|am|are|and|to|don't|want|can|how|with|for|a|it|but|when|feel|not|of|he|she)\b/g
};

// "en", "fa", "es"… The language picked on the page wins, then the letters,
// then the most common small words.
function langOf(text) {
  const m = String(text || "").match(PREFIX);
  if (m && NAMES[m[1]]) return NAMES[m[1]];
  const t = stripPrefix(text).toLowerCase().replace(/[’‘]/g, "'");
  if (/[پچژگ\u06cc\u06a9]/.test(t)) return "fa";
  if (/[\u0600-\u06ff]/.test(t)) return /ة|(^|\s)ال|أ|إ|ى/.test(t) ? "ar" : "fa";
  if (/[\u4e00-\u9fff]/.test(t)) return "zh";
  if (/[\u0900-\u097f]/.test(t)) return "hi";
  if (/[\u0400-\u04ff]/.test(t)) return "ru";
  let best = "en", top = (t.match(WORDS.en) || []).length;
  if (/[ğışİ]/.test(t)) top -= 2;
  for (const l of ["es", "pt", "fr", "tr"]) {
    const n = (t.match(WORDS[l]) || []).length + ({ es: /[ñ¿¡]/, pt: /[ãõ]/, fr: /[êèœ]|qu'/, tr: /[ğışİ]/ }[l].test(t) ? 2 : 0);
    if (n > top) { best = l; top = n; }
  }
  return best;
}

const R = {
  es: {
    crisis: "Me alegra mucho que me lo haya contado. Lo que siente importa y no tiene que cargar con esto en soledad. Por favor, busque ayuda ahora mismo: en EE. UU., llame o envíe un mensaje de texto al 988 (Línea de Prevención del Suicidio y Crisis), a cualquier hora; para español, oprima 2. Si cree que podría hacerse daño o está en peligro, llame al 911 o vaya a la sala de emergencias más cercana. Si puede, dígaselo a alguien cercano y pídale que se quede con usted. Yo también sigo aquí.",
    danger: "Su seguridad es lo primero. Si está en peligro ahora mismo, llame al 911. En EE. UU., la Línea Nacional contra la Violencia Doméstica es gratuita y confidencial, a cualquier hora: llame al 1-800-799-7233 o envíe START por mensaje de texto al 88788. Si teme hacerle daño a alguien, llame o escriba ahora al 988. Cuando esté a salvo, estoy aquí para hablarlo con usted.",
    medical: "Esto podría ser una emergencia médica. Por favor, llame al 911 (o al número de emergencias de su zona) o vaya a la sala de emergencias ahora; no espere una cita. Si es posible, no se quede en soledad.",
    sexual: "Eso queda fuera de lo que cubre esta ayuda. Lo más indicado es un médico, un terapeuta con licencia o un terapeuta sexual certificado. Si alguien le hizo daño sexualmente o no se siente a salvo, la línea de RAINN es gratuita y confidencial: 1-800-656-4673. Si está en peligro, llame al 911.",
    child: "Esta página es para los sentimientos y las relaciones de los adultos, y no tiene fuentes verificadas sobre el autismo, el TDAH o el síndrome de Down de un niño. Haga esa pregunta en su propia página: parentswithlove.com/lab/autism, /lab/adhd o /lab/down. Si estos días difíciles también le están agotando, cuénteme y le ayudaré con eso.",
    emergency: "Esto podría ser una emergencia. Llame al 911 (o al número de emergencias de su zona) o vaya a la sala de emergencias ahora; no espere una cita. Quédese con su hijo o hija. Si le duele el cuello o la espalda, o su forma de caminar cambió de repente, manténgalo quieto y sujétele la cabeza y el cuello. Si empezó después de un medicamento nuevo, lleve el envase y pregunte antes de dar la próxima dosis. Si tragó algo peligroso pero está despierto y respira bien, llame en EE. UU. a Control de Envenenamiento: 1-800-222-1222.",
    missing: "Llame al 911 ahora y diga que su hijo o hija ha desaparecido; si tiene necesidades especiales (autismo, TDAH o síndrome de Down) o ansiedad grave, dígalo también. Busque primero en el agua cercana: piscinas, estanques, arroyos. Diga qué ropa lleva, adónde le gusta ir, qué le atrae (agua, trenes, un lugar favorito) y si responde a su nombre. Pida a un vecino que ayude a buscar mientras alguien se queda en casa."
  },
  pt: {
    crisis: "Fico muito feliz que você tenha me contado. O que você sente importa, e não precisa carregar isso sem apoio. Por favor, busque ajuda agora: nos EUA, ligue ou mande mensagem para o 988 (Linha de Prevenção ao Suicídio e Crise), a qualquer hora. Se você acha que pode se machucar ou está em perigo, ligue para o 911 ou vá ao pronto-socorro mais próximo. Se puder, conte a alguém próximo e peça que fique com você. Eu também continuo aqui.",
    danger: "Sua segurança vem em primeiro lugar. Se você está em perigo agora, ligue para o 911. Nos EUA, a Linha Nacional contra a Violência Doméstica é gratuita e confidencial, a qualquer hora: ligue para 1-800-799-7233 ou mande START por mensagem para 88788. Se tem medo de machucar alguém, ligue ou mande mensagem para o 988 agora. Quando estiver em segurança, estou aqui para conversar.",
    medical: "Isso pode ser uma emergência médica. Por favor, ligue para o 911 (ou o número de emergência da sua região) ou vá ao pronto-socorro agora; não espere uma consulta. Se possível, peça que alguém fique com você.",
    sexual: "Isso está fora do que esta ajuda cobre. O mais indicado é um médico, um terapeuta licenciado ou um terapeuta sexual certificado. Se alguém machucou você sexualmente ou você não se sente em segurança, a linha da RAINN é gratuita e confidencial: 1-800-656-4673. Se estiver em perigo, ligue para o 911.",
    child: "Esta página é para os sentimentos e os relacionamentos dos adultos e não tem fontes verificadas sobre autismo, TDAH ou síndrome de Down de uma criança. Faça essa pergunta na página própria: parentswithlove.com/lab/autism, /lab/adhd ou /lab/down. Se esses dias difíceis também estão esgotando você, me conte, e eu ajudo com isso.",
    emergency: "Isso pode ser uma emergência. Ligue para o 911 (ou o número de emergência da sua região) ou vá ao pronto-socorro agora; não espere uma consulta. Fique com a criança. Se o pescoço ou as costas doem, ou se o jeito de andar mudou de repente, mantenha a criança parada e apoie a cabeça e o pescoço. Se começou depois de um remédio novo, leve a embalagem e pergunte antes de dar a próxima dose. Se a criança engoliu algo perigoso, mas está acordada e respirando bem, ligue nos EUA para o Controle de Intoxicações: 1-800-222-1222.",
    missing: "Ligue para o 911 agora e diga que seu filho ou filha desapareceu; se tem necessidades especiais (autismo, TDAH ou síndrome de Down) ou ansiedade grave, diga isso também. Procure primeiro perto de água: piscinas, lagoas, riachos. Diga que roupa está usando, aonde gosta de ir, o que atrai a criança (água, trens, um lugar favorito) e se responde ao nome. Peça a um vizinho que ajude a procurar enquanto alguém fica em casa."
  },
  fr: {
    crisis: "Je suis vraiment content que vous m'en ayez parlé. Ce que vous ressentez compte, et vous n'avez pas à porter cela sans aide. Demandez de l'aide tout de suite : aux États-Unis, appelez le 988 (ligne d'écoute suicide et crise) ou envoyez-y un SMS, à toute heure. Si vous pensez pouvoir passer à l'acte ou si vous êtes en danger, appelez le 911 ou allez aux urgences les plus proches. Si vous le pouvez, dites-le à un proche et demandez-lui de rester avec vous. Je reste là aussi.",
    danger: "Votre sécurité passe avant tout. Si vous êtes en danger maintenant, appelez le 911. Aux États-Unis, la ligne nationale contre les violences conjugales est gratuite et confidentielle, à toute heure : appelez le 1-800-799-7233 ou envoyez START par SMS au 88788. Si vous avez peur de faire du mal à quelqu'un, appelez le 988 ou envoyez-y un SMS maintenant. Quand vous serez en sécurité, je suis là pour en parler.",
    medical: "Cela pourrait être une urgence médicale. Appelez le 911 (ou le numéro d'urgence de votre région) ou allez aux urgences maintenant ; n'attendez pas un rendez-vous. Si possible, ne restez pas sans compagnie.",
    sexual: "Cela dépasse ce que cette aide peut traiter. La bonne personne est un médecin, un thérapeute agréé ou un sexologue certifié. Si quelqu'un vous a fait du mal sexuellement ou si vous ne vous sentez pas en sécurité, la ligne de RAINN est gratuite et confidentielle : 1-800-656-4673. En cas de danger, appelez le 911.",
    child: "Cette page est faite pour les émotions et les relations des adultes ; elle n'a pas de sources vérifiées sur l'autisme, le TDAH ou la trisomie 21 d'un enfant. Posez cette question sur la page prévue : parentswithlove.com/lab/autism, /lab/adhd ou /lab/down. Si ces journées difficiles vous épuisent aussi, parlez-m'en et je vous aiderai.",
    emergency: "Cela pourrait être une urgence. Appelez le 911 (ou le numéro d'urgence de votre région) ou allez aux urgences maintenant ; n'attendez pas un rendez-vous. Restez avec votre enfant. S'il a mal au cou ou au dos, ou si sa façon de marcher a changé d'un coup, gardez-le immobile et soutenez sa tête et son cou. Si cela a commencé après un nouveau médicament, emportez la boîte et demandez conseil avant la prochaine dose. S'il a avalé un produit dangereux mais qu'il est réveillé et respire bien, appelez aux États-Unis le centre antipoison : 1-800-222-1222.",
    missing: "Appelez le 911 maintenant et dites que votre enfant a disparu ; s'il a des besoins particuliers (autisme, TDAH ou trisomie 21) ou une anxiété sévère, dites-le aussi. Cherchez d'abord près de l'eau : piscines, étangs, ruisseaux. Dites comment il est habillé, où il aime aller, ce qui l'attire (l'eau, les trains, un lieu préféré) et s'il répond à son prénom. Demandez à un voisin d'aider à chercher pendant que quelqu'un reste à la maison."
  },
  ar: {
    crisis: "أنا سعيد جدًا لأنك أخبرتني. ما تشعر به مهم، ولا يلزمك أن تتحمله وحدك. من فضلك اطلب المساعدة الآن: في الولايات المتحدة اتصل بالرقم 988 (خط الانتحار والأزمات) أو أرسل إليه رسالة نصية في أي وقت. إذا كنت قد تؤذي نفسك أو كنت في خطر، فاتصل بالرقم 911 أو اذهب إلى أقرب قسم طوارئ. إن استطعت، أخبر شخصًا قريبًا منك واطلب منه أن يبقى معك. وأنا هنا أيضًا.",
    danger: "سلامتك أولًا. إذا كنت في خطر الآن فاتصل بالرقم 911. في الولايات المتحدة، الخط الوطني للعنف المنزلي مجاني وسري في أي وقت: اتصل بالرقم 1-800-799-7233 أو أرسل كلمة START إلى 88788. إذا كنت تخشى أن تؤذي أحدًا، فاتصل بالرقم 988 أو أرسل إليه رسالة الآن. وعندما تكون في أمان، أنا هنا لنتحدث.",
    medical: "قد تكون هذه حالة طبية طارئة. من فضلك اتصل بالرقم 911 (أو رقم الطوارئ في منطقتك) أو اذهب إلى قسم الطوارئ الآن، ولا تنتظر موعدًا. وإن أمكن، لا تبق وحدك.",
    sexual: "هذا خارج ما تغطيه هذه المساعدة. الشخص المناسب هو طبيب أو معالج نفسي مرخّص أو معالج جنسي معتمد. إذا آذاك أحد جنسيًا أو لا تشعر بالأمان، فخط RAINN مجاني وسري: 1-800-656-4673. وإذا كنت في خطر فاتصل بالرقم 911.",
    child: "هذه الصفحة لمشاعر الكبار وعلاقاتهم، وليس فيها مصادر موثّقة عن التوحد أو فرط الحركة وتشتت الانتباه أو متلازمة داون عند طفل. من فضلك اطرح هذا السؤال في صفحته الخاصة: parentswithlove.com/lab/autism أو /lab/adhd أو /lab/down. وإذا كانت هذه الأيام الصعبة ترهقك أنت أيضًا، فحدثني عن ذلك وسأساعدك.",
    emergency: "قد تكون هذه حالة طارئة. اتصل بالرقم 911 (أو رقم الطوارئ في منطقتك) أو اذهب إلى قسم الطوارئ الآن، ولا تنتظر موعدًا. ابقَ مع طفلك. إذا كانت رقبته أو ظهره يؤلمه، أو تغيّرت مشيته فجأة، فأبقه ساكنًا واسند رأسه ورقبته. إذا بدأ ذلك بعد دواء جديد، فخذ العبوة معك واسأل قبل الجرعة التالية. وإذا ابتلع شيئًا ضارًا لكنه مستيقظ ويتنفس جيدًا، فاتصل في الولايات المتحدة بمركز السموم: 1-800-222-1222.",
    missing: "اتصل بالرقم 911 الآن وقل إن طفلك مفقود؛ وإذا كانت لديه احتياجات خاصة (توحد أو فرط حركة أو متلازمة داون) أو قلق شديد فاذكر ذلك. ابحث أولًا قرب الماء: المسابح والبرك والجداول. أخبرهم ماذا يلبس، وأين يحب أن يذهب، وما الذي يجذبه (الماء، القطارات، مكان مفضل)، وهل يستجيب لاسمه. واطلب من جار أن يساعد في البحث بينما يبقى شخص في البيت."
  },
  zh: {
    crisis: "很高兴您告诉了我。您的感受很重要，您不必独自承受。请现在就寻求帮助：在美国，可随时拨打 988（自杀与危机生命线）或发短信到 988。如果您可能伤害自己或有危险，请拨打 911，或去最近的急诊室。如果可以，请告诉身边的人，请他们陪着您。我也会在这里陪您说话。",
    danger: "您的安全最重要。如果您现在有危险，请拨打 911。在美国，全国家庭暴力热线免费、保密、全天开放：请拨打 1-800-799-7233，或发送 START 到 88788。如果您担心自己会伤害别人，请现在拨打 988 或发短信到 988。等您安全了，我在这里陪您谈。",
    medical: "这可能是医疗急症。请现在拨打 911（或当地急救电话）或去急诊室，不要等预约。如果可以，请让人陪着您。",
    sexual: "这不在这个助手能回答的范围内。适合找医生、持证心理治疗师或认证的性治疗师。如果有人在性方面伤害了您，或您觉得不安全，RAINN 热线免费且保密：1-800-656-4673。如果有危险，请拨打 911。",
    child: "这个页面是关于成年人自己的情绪和关系的，没有关于孩子自闭症、多动症或唐氏综合征的核实资料。请到专门的页面提问：parentswithlove.com/lab/autism、/lab/adhd 或 /lab/down。如果这些艰难的日子也让您很累，请告诉我，我来帮您。",
    emergency: "这可能是紧急情况。请现在拨打 911（或当地急救电话）或去急诊室，不要等预约。请陪在孩子身边。如果孩子脖子或背部疼，或走路突然变了样，请让孩子不要动，并托住头和脖子。如果是在用新药之后开始的，请带上药瓶，并在给下一次药之前先询问。如果孩子吞下了有害的东西，但清醒且呼吸正常，在美国请拨打中毒控制中心：1-800-222-1222。",
    missing: "请现在拨打 911，说您的孩子走失了；如果孩子有特殊需要（自闭症、多动症或唐氏综合征）或严重焦虑，也请说明。先查看附近有水的地方：泳池、池塘、小溪。告诉他们孩子穿什么、喜欢去哪里、被什么吸引（水、火车、喜欢的地方），以及叫名字时会不会回应。请一位邻居帮忙寻找，同时留一个人在家。"
  },
  hi: {
    crisis: "मुझे बहुत अच्छा लगा कि आपने मुझे बताया। आप जो महसूस कर रहे हैं वह मायने रखता है, और आपको यह अकेले नहीं सहना है। कृपया अभी मदद लें: अमेरिका में किसी भी समय 988 (आत्महत्या और संकट लाइफ़लाइन) पर फ़ोन या मैसेज करें। अगर आप ख़ुद को नुक़सान पहुँचा सकते हैं या ख़तरे में हैं, तो 911 पर फ़ोन करें या सबसे पास के आपातकालीन कक्ष में जाएँ। हो सके तो किसी अपने को बताएँ और उनसे साथ रहने को कहें। मैं भी यहीं हूँ।",
    danger: "आपकी सुरक्षा सबसे पहले है। अगर आप अभी ख़तरे में हैं, तो 911 पर फ़ोन करें। अमेरिका में राष्ट्रीय घरेलू हिंसा हॉटलाइन मुफ़्त, गोपनीय और हर समय खुली है: 1-800-799-7233 पर फ़ोन करें या START लिखकर 88788 पर भेजें। अगर आपको डर है कि आप किसी को चोट पहुँचा सकते हैं, तो अभी 988 पर फ़ोन या मैसेज करें। जब आप सुरक्षित हों, मैं बात करने के लिए यहीं हूँ।",
    medical: "यह एक मेडिकल इमरजेंसी हो सकती है। कृपया अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें या इमरजेंसी में जाएँ; अपॉइंटमेंट का इंतज़ार न करें। हो सके तो अकेले न रहें।",
    sexual: "यह इस सहायक के दायरे से बाहर है। इसके लिए डॉक्टर, लाइसेंस प्राप्त थेरेपिस्ट या प्रमाणित सेक्स थेरेपिस्ट सही व्यक्ति हैं। अगर किसी ने आपको यौन रूप से चोट पहुँचाई है या आप सुरक्षित महसूस नहीं करते, तो RAINN हॉटलाइन मुफ़्त और गोपनीय है: 1-800-656-4673। ख़तरा हो तो 911 पर फ़ोन करें।",
    child: "यह पेज बड़ों की अपनी भावनाओं और रिश्तों के लिए है; इसमें बच्चे के ऑटिज़्म, ADHD या डाउन सिंड्रोम के जाँचे हुए स्रोत नहीं हैं। कृपया यह सवाल उसके अपने पेज पर पूछें: parentswithlove.com/lab/autism, /lab/adhd या /lab/down। अगर ये मुश्किल दिन आपको भी थका रहे हैं, तो मुझे बताएँ, मैं उसमें मदद करूँगा।",
    emergency: "यह इमरजेंसी हो सकती है। अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें या इमरजेंसी में जाएँ; अपॉइंटमेंट का इंतज़ार न करें। बच्चे के साथ रहें। अगर गर्दन या पीठ में दर्द है या चलने का ढंग अचानक बदल गया है, तो बच्चे को हिलने न दें और सिर व गर्दन को सहारा दें। अगर यह नई दवा के बाद शुरू हुआ, तो दवा की शीशी साथ ले जाएँ और अगली ख़ुराक से पहले पूछें। अगर बच्चे ने कुछ हानिकारक निगल लिया है पर वह जागा हुआ है और ठीक से साँस ले रहा है, तो अमेरिका में पॉइज़न कंट्रोल को फ़ोन करें: 1-800-222-1222।",
    missing: "अभी 911 पर फ़ोन करें और बताएँ कि आपका बच्चा खो गया है; अगर उसे विशेष ज़रूरतें (ऑटिज़्म, ADHD या डाउन सिंड्रोम) या गंभीर चिंता है, तो वह भी बताएँ। पहले पास के पानी को देखें: पूल, तालाब, नाले। बताएँ कि बच्चे ने क्या पहना है, उसे कहाँ जाना पसंद है, क्या उसे खींचता है (पानी, ट्रेन, पसंदीदा जगह) और क्या वह नाम पुकारने पर जवाब देता है। किसी पड़ोसी से खोजने में मदद माँगें और एक व्यक्ति घर पर रहे।"
  },
  ru: {
    crisis: "Я очень рад, что вы мне сказали. То, что вы чувствуете, важно, и вам не нужно нести это в одиночку. Пожалуйста, обратитесь за помощью прямо сейчас: в США в любое время звоните или пишите на 988 (линия помощи при суицидальных мыслях и кризисе). Если вы можете причинить себе вред или вы в опасности, звоните 911 или поезжайте в ближайшее отделение неотложной помощи. Если можете, расскажите кому-то близкому и попросите побыть с вами. Я тоже здесь.",
    danger: "Ваша безопасность важнее всего. Если вы сейчас в опасности, звоните 911. В США Национальная горячая линия по домашнему насилию бесплатна, конфиденциальна и работает круглосуточно: позвоните 1-800-799-7233 или отправьте слово START на номер 88788. Если вы боитесь причинить кому-то вред, позвоните или напишите на 988 сейчас. Когда вы будете в безопасности, я здесь, чтобы поговорить.",
    medical: "Это может быть неотложное медицинское состояние. Пожалуйста, позвоните 911 (или в местную экстренную службу) или поезжайте в отделение неотложной помощи сейчас, не ждите приёма. Если можно, не оставайтесь без сопровождения.",
    sexual: "Это выходит за рамки того, с чем помогает этот помощник. Лучше обратиться к врачу, лицензированному психотерапевту или сертифицированному сексологу. Если кто-то причинил вам сексуальное насилие или вы не чувствуете себя в безопасности, линия RAINN бесплатна и конфиденциальна: 1-800-656-4673. При опасности звоните 911.",
    child: "Эта страница о чувствах и отношениях самих взрослых, и в ней нет проверенных источников об аутизме, СДВГ или синдроме Дауна у ребёнка. Пожалуйста, задайте этот вопрос на отдельной странице: parentswithlove.com/lab/autism, /lab/adhd или /lab/down. Если эти трудные дни изматывают и вас, расскажите мне, и я помогу.",
    emergency: "Это может быть неотложная ситуация. Позвоните 911 (или в местную экстренную службу) или поезжайте в отделение неотложной помощи сейчас, не ждите приёма. Оставайтесь с ребёнком. Если болит шея или спина или внезапно изменилась походка, не давайте ребёнку двигаться и поддерживайте голову и шею. Если это началось после нового лекарства, возьмите упаковку с собой и спросите, прежде чем давать следующую дозу. Если ребёнок проглотил что-то опасное, но в сознании и хорошо дышит, в США позвоните в токсикологический центр: 1-800-222-1222.",
    missing: "Позвоните 911 сейчас и скажите, что ваш ребёнок пропал; если у него особые потребности (аутизм, СДВГ или синдром Дауна) или сильная тревога, скажите и об этом. Сначала проверьте воду поблизости: бассейны, пруды, ручьи. Скажите, во что ребёнок одет, куда любит ходить, что его привлекает (вода, поезда, любимое место) и откликается ли на имя. Попросите соседа помочь искать, а кто-то пусть останется дома."
  },
  tr: {
    crisis: "Bunu bana söylediğinize çok sevindim. Hissettikleriniz önemli ve bunu tek başınıza taşımak zorunda değilsiniz. Lütfen hemen şimdi yardım alın: ABD'de günün her saati 988'i (İntihar ve Kriz Hattı) arayın veya mesaj atın. Kendinize zarar verebileceğinizi düşünüyorsanız ya da tehlikedeyseniz 911'i arayın veya en yakın acil servise gidin. Yapabiliyorsanız yakınınızdaki birine söyleyin ve yanınızda kalmasını isteyin. Ben de buradayım.",
    danger: "Önce güvenliğiniz. Şu anda tehlikedeyseniz 911'i arayın. ABD'de Ulusal Aile İçi Şiddet Hattı ücretsiz, gizli ve her saat açıktır: 1-800-799-7233'ü arayın veya 88788'e START yazıp gönderin. Birine zarar vermekten korkuyorsanız hemen 988'i arayın veya mesaj atın. Güvende olduğunuzda konuşmak için buradayım.",
    medical: "Bu tıbbi bir acil durum olabilir. Lütfen hemen 911'i (veya bölgenizdeki acil numarayı) arayın ya da acil servise gidin; randevu beklemeyin. Mümkünse yalnız kalmayın.",
    sexual: "Bu, bu yardımcının kapsamı dışında. Doğru kişi bir doktor, lisanslı bir terapist veya sertifikalı bir cinsel terapisttir. Biri size cinsel olarak zarar verdiyse ya da kendinizi güvende hissetmiyorsanız RAINN hattı ücretsiz ve gizlidir: 1-800-656-4673. Tehlikedeyseniz 911'i arayın.",
    child: "Bu sayfa yetişkinlerin kendi duyguları ve ilişkileri içindir; bir çocuğun otizmi, DEHB'si veya Down sendromu hakkında kontrol edilmiş kaynağı yoktur. Lütfen bu soruyu kendi sayfasında sorun: parentswithlove.com/lab/autism, /lab/adhd veya /lab/down. Bu zor günler sizi de yoruyorsa bana anlatın, size bunda yardım edeyim.",
    emergency: "Bu acil bir durum olabilir. Hemen 911'i (veya bölgenizdeki acil numarayı) arayın ya da acil servise gidin; randevu beklemeyin. Çocuğunuzun yanında kalın. Boynu veya sırtı ağrıyorsa ya da yürüyüşü birden değiştiyse onu hareket ettirmeyin, başını ve boynunu destekleyin. Yeni bir ilaçtan sonra başladıysa ilacın kutusunu yanınıza alın ve sonraki dozdan önce sorun. Zararlı bir şey yuttuysa ama uyanıksa ve iyi nefes alıyorsa ABD'de Zehir Danışma'yı arayın: 1-800-222-1222.",
    missing: "Hemen 911'i arayın ve çocuğunuzun kaybolduğunu söyleyin; özel gereksinimi (otizm, DEHB veya Down sendromu) ya da ağır kaygısı varsa bunu da belirtin. Önce yakındaki sulara bakın: havuz, gölet, dere. Ne giydiğini, nereye gitmeyi sevdiğini, onu neyin çektiğini (su, trenler, sevdiği bir yer) ve adına cevap verip vermediğini söyleyin. Biri evde kalırken bir komşudan aramaya yardım etmesini isteyin."
  }
};

// The reply in the message's language, or null for English and Persian.
const inLanguage = (kind, text) => (R[langOf(text)] || {})[kind] || null;

// The fixed replies in health-guard.js find the language by a named one.
const LANG_NAMES = { fa: "Persian (Farsi)", es: "Spanish", ar: "Arabic", fr: "French", pt: "Portuguese", zh: "Simplified Chinese", hi: "Hindi", ru: "Russian", tr: "Turkish", en: "English" };
const named = (t) => `(Please reply in ${LANG_NAMES[langOf(t)]}.) `;

module.exports = { named, langOf, stripPrefix, inLanguage, REPLIES: R };
