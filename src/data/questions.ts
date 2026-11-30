import type { QuizQuestion, RoundNumber } from '../types/game';

export interface RoundMeta {
  round: RoundNumber;
  title: string;
  subtitle: string;
  mechanics: string;
  durationSec: number;
  syllabus: string;
  multiplier: number;
  optionCount: 2 | 4;
  howToPlay: string[];
  scoringRule: string;
  liveQuestionTipHost: string;
  liveQuestionTipPlayer: string;
}

export const ROUND_META: Record<RoundNumber, RoundMeta> = {
  1: {
    round: 1,
    title: '«Артығын кес!»',
    subtitle: 'Жылыну — 4 сұрақ (4 нұсқа)',
    mechanics: '4 нұсқадан мінсіз компрессияны таңдау',
    durationSec: 25,
    syllabus: 'Компрессия түрлері мен шектері',
    multiplier: 1,
    optionCount: 4,
    howToPlay: [
      'Экранда орысша немесе ағылшынша шұбалаңқы сөйлем және 4 аударма нұсқасы беріледі.',
      'Сіз мағынаны жоғалтпайтын, артық сөзі кесілген мінсіз компрессия нұсқасын таңдайсыз.',
      'Барлық ойыншы таңдағанда немесе 25 секунд біткенде жауап автоматты ашылады.',
    ],
    scoringRule: 'Дұрыс жауап: +100 ұпай және жылдамдық үшін +50-ге дейін бонус.',
    liveQuestionTipHost:
      'Ойыншылар 4 нұсқадан мағынаны бұзбайтын мінсіз компрессияны таңдайды (25 сек).',
    liveQuestionTipPlayer:
      'Мағынаны толық сақтайтын, бірақ артық сөздері қысқартылған бір дұрыс нұсқаны таңдаңыз.',
  },
  2: {
    round: 2,
    title: '«Екі нұсқа: Қайсысы дәл?»',
    subtitle: 'Негізгі бөлім — 4 сұрақ (2 нұсқа)',
    mechanics: 'Екі ықшам нұсқадан дәл аударманы таңдау',
    durationSec: 25,
    syllabus: 'Құрылымдық және семантикалық қайта құру',
    multiplier: 1,
    optionCount: 2,
    howToPlay: [
      'Экранда 18–25 сөздік күрделі сөйлем және 2 ықшам қазақша аударма (A немесе B) шығады.',
      'Екі нұсқа да қысқа, бірақ біреуінде маңызды факт жоғалған не мағынасы бұзылған — дәл нұсқаны табыңыз.',
      'Қолмен терудің қажеті жоқ: A не B нұсқасын түртсеңіз жеткілікті.',
    ],
    scoringRule: 'Дұрыс таңдау: +120 ұпай және жылдамдық үшін +40-қа дейін бонус.',
    liveQuestionTipHost:
      'Дуэль форматы: A және B нұсқаларының қайсысы мағынаны бұзбай ықшамдалғанын таңдау (25 сек).',
    liveQuestionTipPlayer:
      'A немесе B нұсқасын мұқият оқып, маңызды фактіні толық сақтаған нұсқаны таңдаңыз.',
  },
  3: {
    round: 3,
    title: '«Тікелей эфир: Компенсация»',
    subtitle: 'Финал — 2 сұрақ (4 нұсқа, x2 ұпай)',
    mechanics: 'Идиома/штамптың дәл компенсациясын таңдау',
    durationSec: 30,
    syllabus: 'Сөйлеуді азайту және компенсациялау',
    multiplier: 2,
    optionCount: 4,
    howToPlay: [
      'Спикер сөзінде сөзбе-сөз аударылмайтын идиома немесе кеңсе штампы бар.',
      '4 нұсқаның ішінен сөзбе-сөз калька емес, міндетті фактіні сақтайтын дәл мағыналық баламаны (компенсацияны) таңдаңыз.',
      'Финалда барлық ұпай 2 еселенеді (x2): дұрыс жауапқа +300-ге дейін ұпай беріледі.',
    ],
    scoringRule: 'x2 ұпай: дұрыс таңдау +200 ұпай және жылдамдық үшін +100-ге дейін бонус.',
    liveQuestionTipHost:
      'Финал (x2 ұпай): 4 нұсқадан идиоманың дәл компенсациясын табу (30 сек).',
    liveQuestionTipPlayer:
      'Идиоманы сөзбе-сөз емес, мағыналық баламамен дұрыс жеткізген және фактіні сақтаған нұсқаны таңдаңыз.',
  },
};

export const ROUND_1_QUESTIONS: QuizQuestion[] = [
  {
    id: 'r1_q0',
    round: 1,
    questionIndex: 0,
    languagePair: 'RU → KZ',
    durationSec: 25,
    sourceText:
      'В настоящее время мы проводим активную работу, направленную на осуществление модернизации транспортной инфраструктуры.',
    options: [
      {
        text: 'Қазіргі уақытта біз көлік инфрақұрылымын жаңғыртуды жүзеге асыруға бағытталған белсенді жұмыс жүргізіп жатырмыз.',
        category: 'no_compression',
        categoryLabel: 'Компрессия жоқ (тым ұзын, сөзбе-сөз)',
      },
      {
        text: 'Қазір көлік инфрақұрылымын жаңғыртып жатырмыз.',
        category: 'ideal',
        categoryLabel: 'Мінсіз компрессия (5 сөз)',
      },
      {
        text: 'Қазір жол салып жатырмыз.',
        category: 'over_compression',
        categoryLabel: 'Шектен тыс компрессия (маңызды ақпарат жоғалған)',
      },
      {
        text: 'Жақын арада көлік қозғалысын толық тоқтатуды жоспарлап отырмыз.',
        category: 'distorted',
        categoryLabel: 'Мағынасы бұрмаланған',
      },
    ],
    correctIndex: 1,
    method: 'Кеңсе штамптарын лексикалық қысқарту',
    explanation:
      '«В настоящее время», «проводим активную работу, направленную на осуществление» сияқты ақпараттық жүгі аз тіркестер түсіп, негізгі ой 5 сөзге сыйды.',
  },
  {
    id: 'r1_q1',
    round: 1,
    questionIndex: 1,
    languagePair: 'EN → KZ',
    durationSec: 25,
    sourceText:
      'At this particular point in time, we are not in a position to provide a definitive answer regarding the final deadline.',
    options: [
      {
        text: 'Осы нақты уақыт сәтінде біз соңғы мерзімге қатысты түпкілікті жауап беру жағдайында емеспіз.',
        category: 'no_compression',
        categoryLabel: 'Компрессия жоқ (сөзбе-сөз калька)',
      },
      {
        text: 'Біз жобаны келесі айда міндетті түрде тапсырамыз.',
        category: 'distorted',
        categoryLabel: 'Мағынасы бұрмаланған',
      },
      {
        text: 'Жауап беруге әлі ерте.',
        category: 'over_compression',
        categoryLabel: 'Шектен тыс компрессия (мерзім туралы факт жоғалған)',
      },
      {
        text: 'Қазір соңғы мерзім жөнінде нақты жауап бере алмаймыз.',
        category: 'ideal',
        categoryLabel: 'Мінсіз компрессия (8 сөз)',
      },
    ],
    correctIndex: 3,
    method: 'Синтаксистік ықшамдау',
    explanation:
      '«At this particular point in time» → «Қазір», «are not in a position to provide» → «бере алмаймыз» болып ықшамдалды, мерзім фактісі толық сақталды.',
  },
  {
    id: 'r1_q2',
    round: 1,
    questionIndex: 2,
    languagePair: 'RU → KZ',
    durationSec: 25,
    sourceText:
      'В случае возникновения каких-либо технических неполадок в работе системы просим вас незамедлительно обратиться в службу поддержки.',
    options: [
      {
        text: 'Жүйеде ақау шықса, дереу қолдау қызметіне хабарласыңыз.',
        category: 'ideal',
        categoryLabel: 'Мінсіз компрессия (7 сөз)',
      },
      {
        text: 'Жүйенің жұмысында қандай да бір техникалық ақаулықтар туындаған жағдайда сізден қолдау көрсету қызметіне тез арада жүгінуіңізді сұраймыз.',
        category: 'no_compression',
        categoryLabel: 'Компрессия жоқ (шұбалаңқы)',
      },
      {
        text: 'Ақау болса, өшіріп қосыңыз.',
        category: 'distorted',
        categoryLabel: 'Мағынасы бұрмаланған',
      },
      {
        text: 'Қолдау қызметіне жазыңыз.',
        category: 'over_compression',
        categoryLabel: 'Шектен тыс компрессия (шарты мен жеделдігі жоғалған)',
      },
    ],
    correctIndex: 0,
    method: 'Құрылымдық қайта құру (шартты рай)',
    explanation:
      '«В случае возникновения... просим вас...» күрделі құрылымы қазақ тілінің табиғи шартты райына («ақау шықса, хабарласыңыз») ауыстырылды.',
  },
  {
    id: 'r1_q3',
    round: 1,
    questionIndex: 3,
    languagePair: 'EN → KZ',
    durationSec: 25,
    sourceText:
      'The delegation expressed its sincere appreciation for the warm hospitality extended by the host country during the three-day summit.',
    options: [
      {
        text: 'Саммит сәтті өтті.',
        category: 'over_compression',
        categoryLabel: 'Шектен тыс компрессия (делегация мен алғыс жоғалған)',
      },
      {
        text: 'Делегация қабылдаушы ел көрсеткен жылы қонақжайлылық үшін үш күндік саммит барысында шын жүректен алғысын білдірді.',
        category: 'no_compression',
        categoryLabel: 'Компрессия жоқ (артық анықтауыштар көп)',
      },
      {
        text: 'Делегация үш күндік саммиттегі қонақжайлылық үшін алғыс білдірді.',
        category: 'ideal',
        categoryLabel: 'Мінсіз компрессия (8 сөз)',
      },
      {
        text: 'Делегация саммиттегі ұйымдастыру сапасын қатаң сынға алды.',
        category: 'distorted',
        categoryLabel: 'Мағынасы бұрмаланған',
      },
    ],
    correctIndex: 2,
    method: 'Семантикалық сығымдау (этикеттік клишелерді қысқарту)',
    explanation:
      '«Sincere appreciation» және «extended by the host country» сияқты этикеттік артық элементтер ықшамдалып, мағыналық өзегі сақталды.',
  },
];

export const ROUND_2_QUESTIONS: QuizQuestion[] = [
  {
    id: 'r2_q0',
    round: 2,
    questionIndex: 0,
    languagePair: 'RU → KZ',
    durationSec: 25,
    sourceText:
      'Уважаемые коллеги, к большому сожалению, в силу сложившихся непредвиденных обстоятельств нам придется перенести запланированное на завтра заседание на следующую неделю.',
    options: [
      {
        text: 'Күтпеген жағдаймен ертеңгі жиын келесі аптаға шегерілді.',
        category: 'ideal',
        categoryLabel: 'Дұрыс компрессия (7 сөз — барлық факт сақталған)',
      },
      {
        text: 'Қиындықтарға байланысты ертеңгі жиын мүлдем болмайды.',
        category: 'distorted',
        categoryLabel: 'Қате: «келесі аптаға шегерілді» фактісі бұрмаланған',
      },
    ],
    correctIndex: 0,
    method: 'Лексикалық және синтаксистік компрессия',
    explanation:
      'Қаратпа («Уважаемые коллеги») мен кіріспе («к большому сожалению») түсіп, негізгі факт («ертеңгі жиын келесі аптаға шегерілді») дәл жеткізілді.',
  },
  {
    id: 'r2_q1',
    round: 2,
    questionIndex: 1,
    languagePair: 'EN → KZ',
    durationSec: 25,
    sourceText:
      'Due to the fact that the budget has not yet been approved by the committee, we cannot start the project this month.',
    options: [
      {
        text: 'Комитет осы айда жаңа жобаны ресми түрде бастайды.',
        category: 'distorted',
        categoryLabel: 'Қате: мағынасы қарама-қарсы бұрмаланған',
      },
      {
        text: 'Бюджет бекітілмегендіктен, жобаны осы айда бастай алмаймыз.',
        category: 'ideal',
        categoryLabel: 'Дұрыс қайта құру (7 сөз — себеп-салдар дәл)',
      },
    ],
    correctIndex: 1,
    method: 'Синтаксистік қайта құру',
    explanation:
      '«Due to the fact that» күрделі шылауы мен ырықсыз етіс қазақ тіліндегі бір ғана себеп-салдар есімшесімен («бекітілмегендіктен») алмастырылды.',
  },
  {
    id: 'r2_q2',
    round: 2,
    questionIndex: 2,
    languagePair: 'RU → KZ',
    durationSec: 25,
    sourceText:
      'По итогам проведенных в Женеве двусторонних переговоров стороны пришли к обоюдному согласию о подписании нового торгового соглашения до конца текущего года.',
    options: [
      {
        text: 'Женевада тараптар сауда келісімін жыл соңында бекітпек.',
        category: 'ideal',
        categoryLabel: 'Дұрыс компрессия (7 сөз — орын, факт, мерзім сақталған)',
      },
      {
        text: 'Женевадағы кездесуде тараптар сауда келісіміне қол қоюдан бас тартты.',
        category: 'distorted',
        categoryLabel: 'Қате: келісім бекіту фактісі бұрмаланған',
      },
    ],
    correctIndex: 0,
    method: 'Семантикалық және лексикалық компрессия',
    explanation:
      '«По итогам проведенных...», «обоюдному согласию о подписании нового...» тіркестері «бекітпек» етістігімен біріктіріліп, 7 сөзге сыйды.',
  },
  {
    id: 'r2_q3',
    round: 2,
    questionIndex: 3,
    languagePair: 'EN → KZ',
    durationSec: 25,
    sourceText:
      'In order to reduce carbon emissions significantly, the government plans to invest heavily in renewable energy sources over the next five years.',
    options: [
      {
        text: 'Үкімет бес жыл бойы көмір өндірісін ұлғайтуды көздеп отыр.',
        category: 'distorted',
        categoryLabel: 'Қате: «жаңартылатын энергия» орнына бөтен факт қойылған',
      },
      {
        text: 'Үкімет бес жылда жаңартылатын энергияға инвестиция салмақ.',
        category: 'ideal',
        categoryLabel: 'Дұрыс компрессия (7 сөз — субъект, мерзім, бағыт толық)',
      },
    ],
    correctIndex: 1,
    method: 'Мағыналық ықшамдау және құрылымдық қайта құру',
    explanation:
      'Мақсат бағыныңқы бөлігі ықшамдалып, негізгі субъект (үкімет), мерзім (бес жыл) және бағыт (жаңартылатын энергия) 7 сөзде толық сақталды.',
  },
];

export const ROUND_3_QUESTIONS: QuizQuestion[] = [
  {
    id: 'r3_q0',
    round: 3,
    questionIndex: 0,
    languagePair: 'EN → KZ',
    durationSec: 30,
    requiredFact: 'Компанияның қаржылық дағдарысы',
    sourceText:
      "Let's not beat around the bush — the company is facing serious financial difficulties right now.",
    options: [
      {
        text: 'Бұтаны айналып соқпайық — компания қазір қаржы тапшылығында.',
        category: 'literal_calque',
        categoryLabel: 'Сөзбе-сөз калька (идиома өтелмеген)',
      },
      {
        text: 'Ашығын айтсақ, компания қаржылық дағдарыста.',
        category: 'ideal',
        categoryLabel: 'Дұрыс компенсация (5 сөз — идиома баламасы табылған)',
      },
      {
        text: 'Ашығын айтсақ, жағдайымыз жаман емес.',
        category: 'fact_missing',
        categoryLabel: 'Қате: негізгі факт (қаржылық дағдарыс) жоғалған',
      },
      {
        text: 'Осы мәселені кейін талқылаймыз.',
        category: 'distorted',
        categoryLabel: 'Мағынасы бұрмаланған',
      },
    ],
    correctIndex: 1,
    method: 'Идиоманы функционалдық баламамен компенсациялау',
    explanation:
      '«Beat around the bush» сөзбе-сөз («бұтаны айналып соғу») аударылмайды; қазақ тіліндегі «Ашығын айтсақ» тіркесімен дәл компенсацияланады.',
  },
  {
    id: 'r3_q1',
    round: 3,
    questionIndex: 1,
    languagePair: 'RU → KZ',
    durationSec: 30,
    requiredFact: 'Бірінші тоқсан және дайын стандарт',
    sourceText:
      'Не стоит изобретать велосипед — мы просто внедрим проверенный стандарт уже в первом квартале.',
    options: [
      {
        text: 'Велосипед ойлап таппай-ақ, жаңа зауыт ашайық.',
        category: 'literal_calque',
        categoryLabel: 'Сөзбе-сөз калька және факт бұрмаланған',
      },
      {
        text: 'Тексерілген стандартты жыл соңына қалдырамыз.',
        category: 'fact_missing',
        categoryLabel: 'Қате: мерзім фактісі (1-тоқсан) бұзылған',
      },
      {
        text: 'Дайын стандартты бірінші тоқсанда енгіземіз.',
        category: 'ideal',
        categoryLabel: 'Дұрыс компенсация (5 сөз — барлық факт сақталған)',
      },
      {
        text: 'Қайтадан басынан бастап жаңа жоба жазамыз.',
        category: 'distorted',
        categoryLabel: 'Мағынасы қарама-қарсы бұрмаланған',
      },
    ],
    correctIndex: 2,
    method: 'Тұрақты тіркесті компенсациялау және сөйлеуді азайту',
    explanation:
      '«Не стоит изобретать велосипед» образды тіркесі мағыналық деңгейде «дайын стандарт» сөзімен өтеліп (компенсация), бірінші тоқсан фактісі толық сақталды.',
  },
];

export const QUESTIONS: QuizQuestion[] = [
  ...ROUND_1_QUESTIONS,
  ...ROUND_2_QUESTIONS,
  ...ROUND_3_QUESTIONS,
];

export function getQuestionKey(round: RoundNumber, questionIndex: number): string {
  return `r${round}_q${questionIndex}`;
}
