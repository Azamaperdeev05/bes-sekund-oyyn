import type { QuestionItem, Round1Question, OpenQuestion, RoundNumber } from '../types/game';

export interface RoundMeta {
  round: RoundNumber;
  title: string;
  subtitle: string;
  mechanics: string;
  durationSec: number;
  syllabus: string;
  multiplier: number;
  wordLimit?: number;
  howToPlay: string[];
  scoringRule: string;
  liveQuestionTipHost: string;
  liveQuestionTipPlayer: string;
}

export const ROUND_META: Record<RoundNumber, RoundMeta> = {
  1: {
    round: 1,
    title: '«Артығын кес!»',
    subtitle: 'Жылыну — 4 сұрақ',
    mechanics: '4 нұсқадан дұрыс компрессияны таңдау',
    durationSec: 15,
    syllabus: 'Компрессия түрлері мен шектері',
    multiplier: 1,
    howToPlay: [
      'Экранда орысша немесе ағылшынша шұбалаңқы сөйлем және 4 аударма нұсқасы беріледі.',
      'Сіз мағынаны жоғалтпайтын, артық сөзі кесілген мінсіз компрессия нұсқасын таңдайсыз.',
      'Барлық ойыншы жауап бергенде немесе 15 секунд біткенде жауап автоматты ашылады.',
    ],
    scoringRule: 'Дұрыс жауап: +100 ұпай және жылдамдық үшін +50-ге дейін бонус.',
    liveQuestionTipHost:
      'Студенттер 4 нұсқадан мағынаны бұзбайтын мінсіз компрессияны таңдайды (15 сек). Барлығы жауап берсе, нәтиже автоматты ашылады.',
    liveQuestionTipPlayer:
      'Мағынаны толық сақтайтын, бірақ артық сөздері қысқартылған бір дұрыс нұсқаны тез таңдаңыз.',
  },
  2: {
    round: 2,
    title: '«Сығымда да жібер!»',
    subtitle: 'Негізгі бөлім — 4 сұрақ',
    mechanics: 'Макс. 7 сөзбен аудару + анонимді дауыс беру',
    durationSec: 30,
    syllabus: 'Құрылымдық және семантикалық қайта құру',
    multiplier: 1,
    wordLimit: 7,
    howToPlay: [
      '18–25 сөздік күрделі сөйлемді қазақ тіліне ең көбі 7 сөзбен ықшамдап аударыңыз.',
      'Сөз саны 7-ден асса, «Жіберу» түймесі қызарып бұғатталады — артық сөздерді кесіңіз.',
      'Уақыт біткен соң барлық жауап авторы жасырын түрде дауыс беруге шығады (өз жауабыңызға дауыс беруге болмайды).',
    ],
    scoringRule: 'Жарамды жауап: +30 ұпай, әр дауыс: +100 ұпай (2 ойыншыда 1–5 жұлдызды бағалау).',
    liveQuestionTipHost:
      'Ойыншылар сөйлемді максимум 7 сөзге сыйдырып аударады. Барлығы жіберген соң жасырын дауыс беру автоматты басталады.',
    liveQuestionTipPlayer:
      'Негізгі ойды жоғалтпай, максимум 7 сөзбен аударып жіберіңіз. 7 сөзден асса түйме бұғатталады.',
  },
  3: {
    round: 3,
    title: '«Тікелей эфир: Компенсация»',
    subtitle: 'Финал — 2 сұрақ (x2 ұпай)',
    mechanics: 'Идиома/штампты макс. 5 сөзге сыйдыру',
    durationSec: 25,
    syllabus: 'Сөйлеуді азайту және компенсациялау',
    multiplier: 2,
    wordLimit: 5,
    howToPlay: [
      'Спикер сөзінде сөзбе-сөз аударылмайтын идиома немесе штамп бар — мағыналық балама (компенсация) табыңыз.',
      'Аудармаңыз 5 сөзден аспауы тиіс және міндетті факт (сан, мерзім, негізгі ой) сақталуы шарт.',
      'Финалда барлық ұпай 2 еселенеді (x2), ал жүргізуші үздік жауапқа «Сарапшы таңдауы» (+150) береді.',
    ],
    scoringRule: 'x2 ұпай: тапсырма +60, әр дауыс +200, жүргізушінің Сарапшы таңдауы +150 бонус.',
    liveQuestionTipHost:
      'Финал (x2 ұпай): идиоманы макс. 5 сөзбен компенсациялап, міндетті фактіні сақтау керек.',
    liveQuestionTipPlayer:
      'Идиоманы сөзбе-сөз емес, мағыналық баламамен 5 сөзге сыйдырыңыз және міндетті фактіні қалдырыңыз.',
  },
};

export const ROUND_1_QUESTIONS: Round1Question[] = [
  {
    id: 'r1_q0',
    round: 1,
    questionIndex: 0,
    languagePair: 'RU → KZ',
    durationSec: 15,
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
    durationSec: 15,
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
    durationSec: 15,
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
    durationSec: 15,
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

export const ROUND_2_QUESTIONS: OpenQuestion[] = [
  {
    id: 'r2_q0',
    round: 2,
    questionIndex: 0,
    languagePair: 'RU → KZ',
    durationSec: 30,
    wordLimit: 7,
    sourceText:
      'Уважаемые коллеги, к большому сожалению, в силу сложившихся непредвиденных обстоятельств нам придется перенести запланированное на завтра заседание на следующую неделю.',
    referenceAnswer: 'Күтпеген жағдаймен ертеңгі жиын келесі аптаға шегерілді.',
    method: 'Лексикалық және синтаксистік компрессия',
    explanation:
      'Қаратпа («Уважаемые коллеги»), кіріспе («к большому сожалению») және қайталанатын қызмет сөздер алынып, барлық факт 7 сөзде берілді.',
  },
  {
    id: 'r2_q1',
    round: 2,
    questionIndex: 1,
    languagePair: 'EN → KZ',
    durationSec: 30,
    wordLimit: 7,
    sourceText:
      'Due to the fact that the budget has not yet been approved by the committee, we cannot start the project this month.',
    referenceAnswer: 'Бюджет бекітілмегендіктен, жобаны осы айда бастай алмаймыз.',
    method: 'Синтаксистік қайта құру',
    explanation:
      '«Due to the fact that» күрделі шылауы мен ырықсыз етіс қазақ тіліндегі бір ғана себеп-салдар есімшесімен («бекітілмегендіктен») алмастырылды.',
  },
  {
    id: 'r2_q2',
    round: 2,
    questionIndex: 2,
    languagePair: 'RU → KZ',
    durationSec: 30,
    wordLimit: 7,
    sourceText:
      'По итогам проведенных в Женеве двусторонних переговоров стороны пришли к обоюдному согласию о подписании нового торгового соглашения до конца текущего года.',
    referenceAnswer: 'Женевада тараптар сауда келісімін жыл соңында бекітпек.',
    method: 'Семантикалық және лексикалық компрессия',
    explanation:
      '«По итогам проведенных...», «обоюдному согласию о подписании нового...» тіркестері «бекітпек» етістігімен біріктіріліп, 7 сөзге сыйды.',
  },
  {
    id: 'r2_q3',
    round: 2,
    questionIndex: 3,
    languagePair: 'EN → KZ',
    durationSec: 30,
    wordLimit: 7,
    sourceText:
      'In order to reduce carbon emissions significantly, the government plans to invest heavily in renewable energy sources over the next five years.',
    referenceAnswer: 'Үкімет бес жылда жаңартылатын энергияға инвестиция салмақ.',
    method: 'Мағыналық ықшамдау және құрылымдық қайта құру',
    explanation:
      'Мақсат бағыныңқы бөлігі ықшамдалып, негізгі субъект (үкімет), мерзім (бес жыл) және бағыт (жаңартылатын энергия) 7 сөзде толық сақталды.',
  },
];

export const ROUND_3_QUESTIONS: OpenQuestion[] = [
  {
    id: 'r3_q0',
    round: 3,
    questionIndex: 0,
    languagePair: 'EN → KZ',
    durationSec: 25,
    wordLimit: 5,
    requiredFact: 'Компанияның қаржылық дағдарысы',
    sourceText:
      "Let's not beat around the bush — the company is facing serious financial difficulties right now.",
    referenceAnswer: 'Ашығын айтсақ, компания қаржылық дағдарыста.',
    method: 'Идиоманы функционалдық баламамен компенсациялау',
    explanation:
      '«Beat around the bush» («бұтаны айналып соғу») сөзбе-сөз аударылмайды; қазақ тіліндегі «Ашығын айтсақ» тіркесімен дәл компенсацияланады (5 сөз).',
  },
  {
    id: 'r3_q1',
    round: 3,
    questionIndex: 1,
    languagePair: 'RU → KZ',
    durationSec: 25,
    wordLimit: 5,
    requiredFact: 'Бірінші тоқсан және дайын стандарт',
    sourceText:
      'Не стоит изобретать велосипед — мы просто внедрим проверенный стандарт уже в первом квартале.',
    referenceAnswer: 'Дайын стандартты бірінші тоқсанда енгіземіз.',
    method: 'Тұрақты тіркесті компенсациялау және сөйлеуді азайту',
    explanation:
      '«Не стоит изобретать велосипед» образды тіркесі мағыналық деңгейде «дайын стандарт» сөзімен өтеліп (компенсация), уақыт пен 5 сөз шегі сақталды.',
  },
];

export const QUESTIONS: QuestionItem[] = [
  ...ROUND_1_QUESTIONS,
  ...ROUND_2_QUESTIONS,
  ...ROUND_3_QUESTIONS,
];

export function getQuestionKey(round: RoundNumber, questionIndex: number): string {
  return `r${round}_q${questionIndex}`;
}
