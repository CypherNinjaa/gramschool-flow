const DAYS_META = [
  { dayIndex: 1, dayName: { en: 'Monday', hi: 'सोमवार' } },
  { dayIndex: 2, dayName: { en: 'Tuesday', hi: 'मंगलवार' } },
  { dayIndex: 3, dayName: { en: 'Wednesday', hi: 'बुधवार' } },
  { dayIndex: 4, dayName: { en: 'Thursday', hi: 'गुरुवार' } },
  { dayIndex: 5, dayName: { en: 'Friday', hi: 'शुक्रवार' } },
  { dayIndex: 6, dayName: { en: 'Saturday', hi: 'शनिवार' } },
];

/**
 * Detect subject track from bilingual subject label.
 * @param {{ en?: string, hi?: string }} subject
 */
function resolveSubjectTrack(subject = {}) {
  const combined = `${subject.en || ''} ${subject.hi || ''}`.toLowerCase();
  if (/(math|गणित|number|fraction|geometry|अंक|जोड़|भिन्न)/.test(combined)) return 'maths';
  if (/(hindi|हिन्दी|हिंदी|व्याकरण|कहानी|पठन)/.test(combined)) return 'hindi';
  if (/(science|विज्ञान|plant|water|matter|बल|जल|पौध)/.test(combined)) return 'science';
  if (/(evs|environment|पर्यावरण|परिवार|फसल|स्वच्छता)/.test(combined)) return 'evs';
  if (/(english|अंग्रेज़ी|अंग्रेजी|phonics|grammar|reading)/.test(combined)) return 'english';
  return 'general';
}

function buildMultiGradeGuidance(classRoom, dayIndex) {
  const grades =
    Array.isArray(classRoom?.gradesCovered) && classRoom.gradesCovered.length > 1
      ? classRoom.gradesCovered.join(' & ')
      : null;

  if (classRoom?.isMultiGrade && grades) {
    const tips = [
      {
        en: `Multi-grade (Grades ${grades}): Introduce the core concept together using concrete props, then assign Grade ${classRoom.gradesCovered[0]} foundational practice and Grade ${classRoom.gradesCovered[classRoom.gradesCovered.length - 1]} extension problems.`,
        hi: `बहु-कक्षा (कक्षा ${grades}): ठोस सामग्री से मुख्य अवधारणा एक साथ समझाएँ, फिर निचली कक्षा को आधारभूत अभ्यास और उच्च कक्षा को विस्तारित प्रश्न दें।`,
      },
      {
        en: `Pair one senior student from Grade ${classRoom.gradesCovered[classRoom.gradesCovered.length - 1]} with a Grade ${classRoom.gradesCovered[0]} buddy for guided slate practice while you rotate between groups.`,
        hi: `स्लेट अभ्यास के लिए बड़ी कक्षा के एक छात्र की जोड़ी छोटी कक्षा के साथी के साथ बनाएँ ताकि आप दोनों समूहों का बारी-बारी मार्गदर्शन कर सकें।`,
      },
    ];
    return tips[dayIndex % tips.length];
  }

  return {
    en: 'Form small learning circles of 4–5 students on floor mats so shy learners participate actively with peers.',
    hi: 'दरी पर 4–5 बच्चों के छोटे सीखने वाले समूह बनाएँ ताकि झिझकने वाले छात्र भी साथियों के साथ सक्रिय भाग लें।',
  };
}

/**
 * Rich 6-day bilingual NCERT/State rural curriculum templates by subject track.
 */
function getTrackTemplates(unitEn, unitHi, focusNotes) {
  const focusSuffixEn = focusNotes ? ` (${focusNotes})` : '';
  const focusSuffixHi = focusNotes ? ` (${focusNotes})` : '';

  return {
    maths: [
      {
        topic: {
          en: `${unitEn}: Counting & Grouping with Pebbles and Sticks${focusSuffixEn}`,
          hi: `${unitHi}: कंकड़ और तीलियों से गिनती व समूह बनाना${focusSuffixHi}`,
        },
        objectives: {
          en: [
            `Build hands-on conceptual clarity of ${unitEn} using bundles of 10 sticks and loose pebbles.`,
            'Connect spoken Hindi/English number names with written numerals on the slate.',
          ],
          hi: [
            `10-10 नीम की तीलियों के बंडल और कंकड़ों से ${unitHi} की ठोस समझ विकसित करना।`,
            'बोलचाल की संख्याओं को स्लेट पर लिखे अंकों से जोड़ना।',
          ],
        },
        activities: {
          en: [
            'Warm-up circle: Clap and skip-count by 2s, 5s, and 10s outdoors.',
            'Hands-on station: Students bundle neem sticks into tens and represent 2- and 3-digit problems with pebbles.',
          ],
          hi: [
            'सक्रिय शुरुआत: आँगन में ताली बजाकर 2, 5 और 10 के अंतर से गिनती बोलना।',
            'प्रयोग गतिविधि: बच्चे नीम की तीलियों के दस-दस के बंडल और खुले कंकड़ों से संख्याएँ बनाएँगे।',
          ],
        },
        teachingAids: {
          en: ['Pebbles', 'Bundles of 10 neem sticks', 'Slate & chalk', 'Rubber bands'],
          hi: ['कंकड़', 'नीम की 10 तीलियों के बंडल', 'स्लेट और चाक', 'रबर बैंड'],
        },
        assessment: {
          en: 'Ask 5 students to build a given number using stick bundles and verify verbally.',
          hi: '5 छात्रों से तीलियों के बंडल द्वारा दी गई संख्या बनवाकर मौखिक जाँच करें।',
        },
        homework: {
          en: 'Count 20 tamarind seeds or grains at home and group them into tens and ones.',
          hi: 'घर पर इमली के 20 बीज या अनाज के दाने गिनकर दहाई और इकाई के समूह बनाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Paper Folding & Slate Grid Practice`,
          hi: `${unitHi}: कागज़ मोड़कर और स्लेट ग्रिड पर अभ्यास`,
        },
        objectives: {
          en: [
            `Practice structured problem solving in ${unitEn} using chalk grids on the classroom floor.`,
            'Identify common mistakes in place alignment and borrowing/sharing.',
          ],
          hi: [
            `कक्षा के फ़र्श पर चाक ग्रिड बनाकर ${unitHi} के सवाल चरणबद्ध हल करना।`,
            'स्थानीय मान और हासिल/बाँटने में होने वाली सामान्य त्रुटियों को सुधारना।',
          ],
        },
        activities: {
          en: [
            'Draw large 3x3 chalk grids on the floor; students jump into place-value columns.',
            'Fold recycled newspaper strips into equal halves and quarters to visualize parts and sharing.',
          ],
          hi: [
            'फ़र्श पर बड़े चाक ग्रिड बनाकर बच्चे इकाई-दहाई-सैकड़ा के खानों में कूदकर उत्तर देंगे।',
            'पुराने अख़बार की पट्टियों को बराबर आधे और चौथाई हिस्सों में मोड़कर समझ बनाना।',
          ],
        },
        teachingAids: {
          en: ['Floor chalk', 'Recycled paper strips', 'Tamarind seeds', 'Blackboard'],
          hi: ['फ़र्श चाक', 'अख़बार की पट्टियाँ', 'इमली के बीज', 'श्यामपट्ट'],
        },
        assessment: {
          en: 'Quick 3-question slate check where students hold up slates simultaneously.',
          hi: '3 छोटे प्रश्नों की त्वरित स्लेट जाँच—सभी बच्चे एक साथ स्लेट ऊपर दिखाएँ।',
        },
        homework: {
          en: 'Solve 4 simple daily-life word sums with an elder sibling or parent.',
          hi: 'बड़े भाई-बहन या अभिभावक के साथ दैनिक जीवन से जुड़े 4 छोटे सवाल हल करें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Village Haat (Market) Roleplay Sums`,
          hi: `${unitHi}: गाँव के हाट-बाज़ार की भूमिका द्वारा गणित`,
        },
        objectives: {
          en: [
            'Apply classroom arithmetic to real village market buying, weighing, and change calculation.',
            'Encourage mental math confidence in both Hindi and English.',
          ],
          hi: [
            'गाँव के हाट-बाज़ार में खरीद-बिक्री, तौल और छुट्टे पैसों की गणना में गणित का प्रयोग करना।',
            'हिन्दी और अंग्रेज़ी दोनों में मौखिक गणना का आत्मविश्वास बढ़ाना।',
          ],
        },
        activities: {
          en: [
            'Set up a mock sabzi-mandi using leaf price tags (Rs 5, Rs 10, Rs 25) and pebble coins.',
            'Student pairs act as shopkeeper and customer, verifying total cost on slate.',
          ],
          hi: [
            'पत्तों पर मूल्य पर्चियाँ (₹5, ₹10, ₹25) और कंकड़ के सिक्के रखकर नकली सब्ज़ी-मंडी सजाएँ।',
            'जोड़ी में एक दुकानदार और एक ग्राहक बनकर स्लेट पर कुल हिसाब जाँचें।',
          ],
        },
        teachingAids: {
          en: ['Leaf flashcards with numbers', 'Pebble tokens', 'Chalk & slate', 'Old cardboard boxes'],
          hi: ['संख्या लिखे पत्तों के फ़्लैशकार्ड', 'कंकड़ के सिक्के', 'स्लेट और चाक', 'पुराने गत्ते के डिब्बे'],
        },
        assessment: {
          en: 'Observe each pair’s change calculation during roleplay and note who needs extra support.',
          hi: 'रोलप्ले के दौरान प्रत्येक जोड़ी के हिसाब को देखें और सहायता की ज़रूरत वाले बच्चों को चिह्नित करें।',
        },
        homework: {
          en: 'Ask parents the price of 3 household items and write them in descending order.',
          hi: 'घर की 3 वस्तुओं के दाम पूछकर उन्हें घटते क्रम में कॉपी में लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Measurement with Handspan, Rope & Bottle`,
          hi: `${unitHi}: बित्ते, रस्सी और बोतल से मापन गतिविधि`,
        },
        objectives: {
          en: [
            'Estimate and compare length, weight, and capacity using non-standard rural tools before standard units.',
            'Record observations neatly in a two-column table.',
          ],
          hi: [
            'मानक इकाइयों से पहले बित्ते, रस्सी और गिलास से लंबाई व धारिता का अनुमान और तुलना करना।',
            'दो-स्तंभ तालिका में अपने मापन के परिणाम साफ़ लिखना।',
          ],
        },
        activities: {
          en: [
            'Measure classroom mat length in handspans (bitta) and compare across 4 students.',
            'Use a 1-meter knotted rope to measure blackboard width and door height.',
          ],
          hi: [
            'बच्चे अपने बित्ते से दरी की लंबाई नापकर आपस में तुलना करेंगे।',
            '1 मीटर की गाँठदार रस्सी से श्यामपट्ट की चौड़ाई और दरवाज़े की ऊँचाई मापना।',
          ],
        },
        teachingAids: {
          en: ['1-meter knotted jute rope', 'Plastic cup/bottle', 'Wooden ruler', 'Chalk'],
          hi: ['गाँठदार 1 मीटर रस्सी', 'प्लास्टिक कप/बोतल', 'लकड़ी का फ़ुट्टा', 'चाक'],
        },
        assessment: {
          en: 'Students estimate the desk length first, then check against rope measurement.',
          hi: 'छात्र पहले मेज़ की लंबाई का अनुमान लगाएँ और फिर रस्सी से जाँच करें।',
        },
        homework: {
          en: 'Measure your cot (charpai) length in handspans and note it down.',
          hi: 'घर की चारपाई की लंबाई बित्ते से मापकर लिखकर लाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Pattern Hunt & Peer Problem Cards`,
          hi: `${unitHi}: पैटर्न की खोज और सहपाठी प्रश्न कार्ड`,
        },
        objectives: {
          en: [
            `Consolidate weekly mastery of ${unitEn} with peer-authored challenge cards.`,
            'Strengthen geometric and numeric pattern recognition from nature.',
          ],
          hi: [
            `सहपाठियों द्वारा बनाए गए कार्ड से ${unitHi} की साप्ताहिक दक्षता पक्की करना।`,
            'प्रकृति में मौजूद संख्यात्मक और ज्यामितीय पैटर्न पहचानना।',
          ],
        },
        activities: {
          en: [
            'Arrange leaves, twigs, and pebbles in repeating patterns (A-B-A-B, increasing by 2).',
            'Students create 1 problem on a leaf/paper card and swap with a classmate to solve.',
          ],
          hi: [
            'पत्तों, टहनियों और कंकड़ों से दोहराव और बढ़ते क्रम के पैटर्न सजाना।',
            'प्रत्येक छात्र एक प्रश्न पत्तों/कागज़ के कार्ड पर बनाकर दूसरे मित्र से हल करवाएगा।',
          ],
        },
        teachingAids: {
          en: ['Leaves and twigs', 'Pebbles', 'Recycled paper cards', 'Slate & chalk'],
          hi: ['पत्ते और टहनियाँ', 'कंकड़', 'पुराने कागज़ के कार्ड', 'स्लेट और चाक'],
        },
        assessment: {
          en: 'Collect 5-problem mini exit slip on slate covering all concepts from Mon–Thu.',
          hi: 'सोमवार से गुरुवार तक के बिंदुओं पर 5 छोटे सवालों की स्लेट जाँच करें।',
        },
        homework: {
          en: 'Draw 2 rangoli or leaf patterns in your notebook using simple shapes.',
          hi: 'अपनी कॉपी में सरल आकृतियों से 2 रंगोली या पत्तों के पैटर्न बनाएँ।',
        },
      },
      {
        topic: {
          en: `Saturday Ganit Mela: Joyful Revision & Games (${unitEn})`,
          hi: `शनिवार गणित मेला: खेल-खेल में पुनरावृत्ति (${unitHi})`,
        },
        objectives: {
          en: [
            'Revise the entire week in a joyful, zero-stress relay and oral quiz format.',
            'Identify any learner needing Monday morning remedial attention.',
          ],
          hi: [
            'तनावमुक्त खेल और मौखिक प्रश्नोत्तरी के ज़रिए पूरे सप्ताह की पुनरावृत्ति करना।',
            'सोमवार के उपचारात्मक अभ्यास हेतु ज़रूरतमंद छात्रों की पहचान करना।',
          ],
        },
        activities: {
          en: [
            'Number hopscotch (kith-kith) drawn with chalk in the school courtyard.',
            'Team pebble relay: Groups race to assemble the target sum or pattern on floor circles.',
          ],
          hi: [
            'स्कूल के आँगन में चाक से संख्या किथ-किथ (हॉपस्कॉच) खेल।',
            'समूह दौड़: टीमें फ़र्श के गोलों में सही कंकड़ और तीलियाँ जमाकर लक्ष्य संख्या बनाएँगी।',
          ],
        },
        teachingAids: {
          en: ['Courtyard chalk', 'Pebbles & sticks', 'Number flashcards', 'Whistle/clap'],
          hi: ['आँगन का चाक', 'कंकड़ और तीलियाँ', 'संख्या फ़्लैशकार्ड', 'सीटी/ताली'],
        },
        assessment: {
          en: 'Record weekly mastery level (Low/Medium/High) in teacher feedback log.',
          hi: 'साप्ताहिक समझ स्तर (कम/मध्यम/उच्च) शिक्षक फ़ीडबैक लॉग में दर्ज करें।',
        },
        homework: {
          en: 'Play a counting or riddle game with younger children in your neighbourhood.',
          hi: 'मोहल्ले के छोटे बच्चों के साथ गिनती या पहेली का खेल खेलें।',
        },
      },
    ],
    hindi: [
      {
        topic: {
          en: `${unitEn}: Oral Storytelling & Sound-Letter Mapping`,
          hi: `${unitHi}: लोक-कथा वाचन और ध्वनि-अक्षर पहचान`,
        },
        objectives: {
          en: [
            `Spark listening comprehension around ${unitEn} through familiar rural storytelling.`,
            'Connect spoken sounds and matras with chalk letters on slate.',
          ],
          hi: [
            `ग्रामीण परिवेश की कहानी के माध्यम से ${unitHi} में सुनने और समझने की क्षमता बढ़ाना।`,
            'बोली जाने वाली ध्वनियों और मात्राओं को स्लेट पर अक्षरों से जोड़ना।',
          ],
        },
        activities: {
          en: [
            'Teacher narrates a short story with voice modulation; students predict the ending.',
            'Trace key words from the story in sand trays or on slates with wet chalk.',
          ],
          hi: [
            'शिक्षक हाव-भाव के साथ कहानी सुनाएँगे और बच्चे बीच में कहानी का अंत अनुमान लगाएँगे।',
            'कहानी के मुख्य शब्दों को रेत की थाली या गीले चाक से स्लेट पर लिखकर अभ्यास।',
          ],
        },
        teachingAids: {
          en: ['Sand tray / slate', 'Chalk', 'Leaf & paper word cards', 'Story picture chart'],
          hi: ['रेत की थाली / स्लेट', 'चाक', 'पत्तों व कागज़ के शब्द कार्ड', 'चित्र चार्ट'],
        },
        assessment: {
          en: 'Ask 4 comprehension questions ("Who?", "Where?", "Why?") orally in Hindi.',
          hi: 'कहानी से जुड़े 4 मौखिक प्रश्न ("कौन?", "कहाँ?", "क्यों?") पूछकर समझ जाँचें।',
        },
        homework: {
          en: 'Listen to a folk tale from your grandparents and share 2 lines tomorrow.',
          hi: 'दादा-दादी या माता-पिता से एक लोक-कथा सुनकर कल 2 वाक्य सुनाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Picture Reading & Word Building with Leaf Cards`,
          hi: `${unitHi}: चित्र पठन और पत्तों के कार्ड से शब्द निर्माण`,
        },
        objectives: {
          en: [
            'Build vocabulary by naming village objects, crops, and helpers from picture prompts.',
            'Join consonant and matra cards to form meaningful 2- and 3-syllable words.',
          ],
          hi: [
            'चित्र देखकर गाँव की वस्तुओं, फसलों और मददगारों के नाम बोलते हुए शब्द-भंडार बढ़ाना।',
            'अक्षर और मात्रा कार्ड जोड़कर सार्थक 2 व 3 अक्षर के शब्द बनाना।',
          ],
        },
        activities: {
          en: [
            'Leaf flashcard swap: Write akshar/matra on broad leaves with chalk; pairs combine them into words.',
            'Shared reading from blackboard: Track words left-to-right using a wooden pointer.',
          ],
          hi: [
            'चौड़े पत्तों पर चाक से अक्षर/मात्रा लिखकर जोड़ियाँ नए शब्द बनाएँगी।',
            'श्यामपट्ट पर लकड़ी की छड़ी से बाएँ से दाएँ उँगली रखकर सामूहिक पठन।',
          ],
        },
        teachingAids: {
          en: ['Broad leaves & chalk', 'Blackboard pointer', 'Newspaper cutouts', 'Slate'],
          hi: ['चौड़े पत्ते और चाक', 'श्यामपट्ट छड़ी', 'अख़बार की कतरनें', 'स्लेट'],
        },
        assessment: {
          en: 'Each student reads 3 new words built by their pair partner.',
          hi: 'प्रत्येक छात्र अपने साथी द्वारा बनाए गए 3 नए शब्द पढ़कर सुनाएगा।',
        },
        homework: {
          en: 'Write 5 things seen on the way from school to home.',
          hi: 'स्कूल से घर जाते समय दिखीं 5 वस्तुओं के नाम कॉपी में लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Grammar in Context (Naming & Action Words)`,
          hi: `${unitHi}: संदर्भ में व्याकरण (संज्ञा और क्रिया शब्द)`,
        },
        objectives: {
          en: [
            'Distinguish naming words (संज्ञा) and action words (क्रिया) from everyday classroom life.',
            'Construct clean 4–5 word sentences with proper punctuation (पूर्ण विराम).',
          ],
          hi: [
            'दैनिक जीवन से संज्ञा (नाम वाले शब्द) और क्रिया (काम वाले शब्द) में अंतर पहचानना।',
            'पूर्ण विराम (।) के साथ 4–5 शब्दों के शुद्ध वाक्य बनाना।',
          ],
        },
        activities: {
          en: [
            'Action charades: One student mimes farming, sweeping, or reading; class guesses the verb.',
            'Two baskets labeled "नाम (Noun)" and "काम (Verb)": Sort word slips into the right basket.',
          ],
          hi: [
            'अभिनय खेल: एक छात्र खेती, झाड़ू लगाने या पढ़ने का अभिनय करेगा, कक्षा क्रिया शब्द बताएगी।',
            '"नाम वाले शब्द" और "काम वाले शब्द" की दो टोकरियों में शब्द पर्चियाँ छाँटना।',
          ],
        },
        teachingAids: {
          en: ['Two bamboo baskets', 'Paper word slips', 'Chalk & slate', 'Charcoal pencils'],
          hi: ['बाँस की दो टोकरियाँ', 'कागज़ की शब्द पर्चियाँ', 'स्लेट और चाक', 'पेंसिल'],
        },
        assessment: {
          en: 'Check 3 sentences written on each student’s slate for verb agreement and purna viram.',
          hi: 'प्रत्येक छात्र की स्लेट पर लिखे 3 वाक्यों में क्रिया और पूर्ण विराम की जाँच करें।',
        },
        homework: {
          en: 'Write 3 sentences describing what your family does in the morning.',
          hi: 'सुबह घर में सब लोग क्या-क्या काम करते हैं, इस पर 3 वाक्य लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Expressive Poetry Recitation & Rhythm`,
          hi: `${unitHi}: लयबद्ध कविता पाठ और भाव-भंगिमा`,
        },
        objectives: {
          en: [
            'Develop fluency, rhythm, and pronunciation through choral and small-group recitation.',
            'Identify rhyming words (तुकांत शब्द) naturally.',
          ],
          hi: [
            'सामूहिक और समूहवार सस्वर पाठ से पठन प्रवाह और शुद्ध उच्चारण विकसित करना।',
            'कविता में से तुकांत शब्द (मिलती-जुलती ध्वनि वाले शब्द) खोजना।',
          ],
        },
        activities: {
          en: [
            'Clap-and-chant recitation of a monsoon/nature poem in Hindi.',
            'Rhyme chain circle: Teacher says "पानी", students add "रानी, कहानी, नानी".',
          ],
          hi: [
            'ताली की ताल पर प्रकृति/वर्षा से जुड़ी हिन्दी कविता का सस्वर गायन।',
            'तुकांत शृंखला खेल: शिक्षक कहें "पानी", बच्चे जोड़ें "रानी, कहानी, नानी"।',
          ],
        },
        teachingAids: {
          en: ['Textbook / poem chart', 'Chalkboard', 'Dholak or clap rhythm'],
          hi: ['पाठ्यपुस्तक / कविता चार्ट', 'श्यामपट्ट', 'ताली/ताल'],
        },
        assessment: {
          en: 'Students pair-read two stanzas aloud while teacher notes reading fluency.',
          hi: 'जोड़ी में छात्र कविता की दो पंक्तियाँ पढ़कर सुनाएँ और शिक्षक प्रवाह का आकलन करें।',
        },
        homework: {
          en: 'Find 4 rhyming word pairs and write them neatly.',
          hi: '4 तुकांत शब्दों की जोड़ियाँ खोजकर साफ़ लिखकर लाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Guided Paragraph Writing & Peer Editing`,
          hi: `${unitHi}: निर्देशित अनुच्छेद लेखन और सहपाठी सुधार`,
        },
        objectives: {
          en: [
            `Write a cohesive 4–6 sentence paragraph linked to ${unitEn}.`,
            'Practice respectful peer feedback for spelling and matra accuracy.',
          ],
          hi: [
            `${unitHi} विषय पर 4–6 वाक्यों का सुगठित अनुच्छेद लिखना।`,
            'मात्रा और वर्तनी सुधारने हेतु सहपाठी के साथ सहयोग करना।',
          ],
        },
        activities: {
          en: [
            'Brainstorm 6 helper words on the blackboard before writing.',
            'Guided writing on slates/notebooks followed by buddy checking for missing matras.',
          ],
          hi: [
            'लेखन से पहले श्यामपट्ट पर 6 सहायक शब्दों का शब्द-जाल बनाना।',
            'निर्देशित लेखन के बाद जोड़ीदार द्वारा छूटी हुई मात्राओं की जाँच।',
          ],
        },
        teachingAids: {
          en: ['Blackboard word web', 'Notebooks / slates', 'Chalk'],
          hi: ['श्यामपट्ट शब्द-जाल', 'कॉपी / स्लेट', 'चाक'],
        },
        assessment: {
          en: 'Review 5 randomly selected notebooks in class and highlight one strength per child.',
          hi: 'कक्षा में 5 कॉपियों की जाँच कर प्रत्येक बच्चे की एक विशेषता की सराहना करें।',
        },
        homework: {
          en: 'Draw a small picture beside your paragraph to illustrate it.',
          hi: 'अपने लिखे अनुच्छेद के पास उससे जुड़ा एक छोटा चित्र बनाएँ।',
        },
      },
      {
        topic: {
          en: `Saturday Bal Sabha: Reading Corner & Drama (${unitEn})`,
          hi: `शनिवार बाल सभा: पठन कोना और लघु नाटिका (${unitHi})`,
        },
        objectives: {
          en: [
            'Build stage confidence and love for Hindi reading through Bal Sabha.',
            'Review the week’s vocabulary and reading comprehension joyfully.',
          ],
          hi: [
            'बाल सभा के माध्यम से मंच पर बोलने का आत्मविश्वास और पठन प्रेम जगाना।',
            'पूरे सप्ताह के नए शब्दों व पाठ की आनंदपूर्ण पुनरावृत्ति करना।',
          ],
        },
        activities: {
          en: [
            '3-minute group skit dramatizing Monday’s story.',
            'Open reading mat: Students pick story cards and read aloud to peers.',
          ],
          hi: [
            'सोमवार की कहानी पर 3 मिनट की समूह लघु नाटिका।',
            'खुली पठन दरी: बच्चे कहानी कार्ड चुनकर साथियों को पढ़कर सुनाएँ।',
          ],
        },
        teachingAids: {
          en: ['Story cards', 'Simple paper masks', 'Floor mat (dari)'],
          hi: ['कहानी कार्ड', 'कागज़ के मुखौटे', 'दरी'],
        },
        assessment: {
          en: 'Log weekly Hindi fluency and engagement rating in GramSchool Flow.',
          hi: 'साप्ताहिक हिन्दी पठन व सहभागिता स्तर ग्रामस्कूल फ़्लो में दर्ज करें।',
        },
        homework: {
          en: 'Read any 1 short story or newspaper headline aloud at home.',
          hi: 'घर पर कोई 1 छोटी कहानी या अख़बार की सुर्खी ज़ोर से पढ़कर सुनाएँ।',
        },
      },
    ],
    science: [
      {
        topic: {
          en: `${unitEn}: Real-Specimen Observation Around Schoolyard`,
          hi: `${unitHi}: विद्यालय प्रांगण से वास्तविक नमूनों का अवलोकन`,
        },
        objectives: {
          en: [
            `Observe real examples of ${unitEn} collected safely from the school campus.`,
            'Record 3 clear sensory observations (shape, texture, behavior).',
          ],
          hi: [
            `विद्यालय परिसर से सुरक्षित रूप से एकत्र नमूनों द्वारा ${unitHi} का प्रत्यक्ष अवलोकन करना।`,
            'आकार, बनावट और गुण से जुड़े 3 स्पष्ट अवलोकन लिखना।',
          ],
        },
        activities: {
          en: [
            'Guided 10-minute nature walk collecting fallen leaves, stones, or soil samples.',
            'Group sorting table on courtyard mat: Compare specimens and label parts with chalk.',
          ],
          hi: [
            '10 मिनट की निर्देशित प्रकृति सैर में गिरे पत्ते, पत्थर या मिट्टी के नमूने एकत्र करना।',
            'दरी पर नमूनों का वर्गीकरण और चाक से उनके भागों के नाम लिखना।',
          ],
        },
        teachingAids: {
          en: ['Fallen leaves & roots', 'Soil & pebbles', 'Chalk & slate', 'Newspaper sheet'],
          hi: ['गिरे पत्ते व जड़ें', 'मिट्टी और कंकड़', 'स्लेट और चाक', 'अख़बार'],
        },
        assessment: {
          en: 'Students sketch one observed specimen and label at least 3 parts.',
          hi: 'छात्र एक नमूने का चित्र बनाकर कम-से-कम 3 भागों के नाम लिखेंगे।',
        },
        homework: {
          en: 'Observe one plant or kitchen ingredient at home and note 2 uses.',
          hi: 'घर पर किसी एक पौधे या रसोई सामग्री को देखकर उसके 2 उपयोग लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Low-Cost Classroom Experiment & Prediction`,
          hi: `${unitHi}: कम लागत वाला कक्षा प्रयोग और अनुमान`,
        },
        objectives: {
          en: [
            'Practice the Predict -> Observe -> Explain scientific cycle.',
            'Demonstrate core principles using plastic bottles, water, cloth, or sticks.',
          ],
          hi: [
            '"अनुमान -> अवलोकन -> कारण" की वैज्ञानिक पद्धति का अभ्यास करना।',
            'प्लास्टिक बोतल, पानी, कपड़े और तीलियों से मुख्य सिद्धांत का प्रदर्शन करना।',
          ],
        },
        activities: {
          en: [
            'Cut-bottle filtration/sink-float or lever balance test using household items.',
            'Students predict outcomes by raising hands before testing each item.',
          ],
          hi: [
            'कटी बोतल से जल छनन / तैरना-डूबना या तराजू संतुलन का सरल प्रयोग।',
            'प्रत्येक वस्तु के परीक्षण से पहले बच्चे हाथ उठाकर अपना अनुमान बताएँगे।',
          ],
        },
        teachingAids: {
          en: ['Recycled plastic bottle', 'Sand, gravel & charcoal', 'Cotton cloth', 'Clean water'],
          hi: ['पुरानी प्लास्टिक बोतल', 'रेत, कंकड़ व कोयला', 'सूती कपड़ा', 'साफ़ पानी'],
        },
        assessment: {
          en: 'Ask students to explain WHY the result matched or differed from their prediction.',
          hi: 'छात्रों से पूछें कि परिणाम उनके अनुमान से क्यों मिला या अलग क्यों रहा।',
        },
        homework: {
          en: 'Discuss today’s experiment with family and ask how water/tools are cleaned or used at home.',
          hi: 'आज के प्रयोग पर परिवार से चर्चा करें और घर में उपयोग होने वाले तरीके जानें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Concept Diagramming & Bilingual Flashcards`,
          hi: `${unitHi}: अवधारणा चित्र और द्विभाषी फ़्लैशकार्ड`,
        },
        objectives: {
          en: [
            `Organize cause-and-effect ideas of ${unitEn} into a labeled diagram.`,
            'Connect key Hindi scientific terms with their English equivalents.',
          ],
          hi: [
            `${unitHi} के कारण-प्रभाव बिंदुओं को नामांकित चित्र के रूप में व्यवस्थित करना।`,
            'प्रमुख वैज्ञानिक शब्दों को हिन्दी और अंग्रेज़ी दोनों में समझना।',
          ],
        },
        activities: {
          en: [
            'Blackboard flow diagram built collaboratively from student answers.',
            'Match bilingual leaf/paper flashcards (e.g., Root/जड़, Stem/तना, Filter/छनन).',
          ],
          hi: [
            'बच्चों के उत्तरों से श्यामपट्ट पर चरणबद्ध प्रवाह-चित्र तैयार करना।',
            'द्विभाषी पत्ता/कागज़ कार्ड मिलाना (जैसे जड़/Root, तना/Stem, छनन/Filter)।',
          ],
        },
        teachingAids: {
          en: ['Leaf flashcards', 'Coloured chalk', 'Cardboard strips'],
          hi: ['पत्तों के फ़्लैशकार्ड', 'रंगीन चाक', 'गत्ते की पट्टियाँ'],
        },
        assessment: {
          en: 'Quick 4-pair matching drill on the blackboard.',
          hi: 'श्यामपट्ट पर 4 जोड़ियों के मिलान का त्वरित अभ्यास।',
        },
        homework: {
          en: 'Write 5 bilingual science words learned today in your notebook.',
          hi: 'आज सीखे गए 5 वैज्ञानिक शब्द हिन्दी व अंग्रेज़ी दोनों में लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Village Health, Agriculture & Daily Connection`,
          hi: `${unitHi}: गाँव का स्वास्थ्य, कृषि और दैनिक जीवन से जुड़ाव`,
        },
        objectives: {
          en: [
            'Connect science concepts to clean water, seasonal crops, nutrition, and energy saving.',
            'Build problem-solving attitudes toward local village challenges.',
          ],
          hi: [
            'विज्ञान की अवधारणा को स्वच्छ जल, मौसमी फसलों, पोषण और ऊर्जा बचत से जोड़ना।',
            'गाँव की स्थानीय समस्याओं के प्रति समाधानकारी सोच विकसित करना।',
          ],
        },
        activities: {
          en: [
            'Small-group discussion: How does this science idea help a farmer or household?',
            'Create a 3-rule "Swachh & Healthy Village" mini poster on recycled chart paper.',
          ],
          hi: [
            'समूह चर्चा: यह वैज्ञानिक सिद्धांत किसान या घर के काम में कैसे मदद करता है?',
            'पुराने चार्ट पेपर पर 3 नियमों वाला "स्वच्छ व स्वस्थ गाँव" मिनी पोस्टर बनाना।',
          ],
        },
        teachingAids: {
          en: ['Local grain/crop samples', 'Recycled paper chart', 'Charcoal/chalk'],
          hi: ['स्थानीय अनाज/फसल नमूने', 'पुराना चार्ट पेपर', 'चाक/पेंसिल'],
        },
        assessment: {
          en: 'Each group presents one practical habit they will adopt this week.',
          hi: 'प्रत्येक समूह इस सप्ताह अपनाई जाने वाली एक व्यावहारिक आदत प्रस्तुत करेगा।',
        },
        homework: {
          en: 'Check water storage vessels or kitchen garden at home and note one improvement.',
          hi: 'घर पर पानी के बर्तन या बाड़ी की जाँच कर एक सुधार बिंदु लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Oral Quiz & Reasoning Practice`,
          hi: `${unitHi}: मौखिक विज्ञान प्रश्नोत्तरी और तर्क अभ्यास`,
        },
        objectives: {
          en: [
            'Answer "What happens if..." reasoning questions rather than rote definitions.',
            'Clear up common misconceptions observed earlier in the week.',
          ],
          hi: [
            'रटने के बजाय "यदि ऐसा हो तो क्या होगा..." जैसे तार्किक प्रश्नों के उत्तर देना।',
            'सप्ताह के दौरान सामने आई भ्रांतियों को दूर करना।',
          ],
        },
        activities: {
          en: [
            'True/False corner game: Students step left for True and right for False, then justify why.',
            'Complete a 5-question short slate worksheet.',
          ],
          hi: [
            'सही/गलत कोना खेल: बच्चे सही के लिए बाएँ और गलत के लिए दाएँ कदम बढ़ाकर कारण बताएँगे।',
            '5 संक्षिप्त प्रश्नों का स्लेट अभ्यास।',
          ],
        },
        teachingAids: {
          en: ['Chalk lines', 'Slates', 'Specimen box'],
          hi: ['चाक रेखाएँ', 'स्लेट', 'नमूना डिब्बा'],
        },
        assessment: {
          en: 'Evaluate reasoning accuracy in the 5-question slate check.',
          hi: '5 प्रश्नों की स्लेट जाँच में बच्चों के तर्क की सटीकता परखें।',
        },
        homework: {
          en: 'Think of one curiosity question from nature to bring to Saturday Bal Vigyan Sabha.',
          hi: 'शनिवार बाल विज्ञान सभा के लिए प्रकृति से जुड़ा एक जिज्ञासा प्रश्न सोचकर लाएँ।',
        },
      },
      {
        topic: {
          en: `Saturday Bal Vigyan Sabha: Model Showcase & Review (${unitEn})`,
          hi: `शनिवार बाल विज्ञान सभा: मॉडल प्रदर्शनी व पुनरावृत्ति (${unitHi})`,
        },
        objectives: {
          en: [
            'Present weekly hands-on models and drawings confidently to classmates.',
            'Celebrate curiosity and summarize key takeaways.',
          ],
          hi: [
            'सप्ताह में बनाए गए मॉडल और चित्र साथियों के सामने आत्मविश्वास से प्रस्तुत करना।',
            'जिज्ञासा का उत्सव मनाते हुए मुख्य बिंदुओं का सारांश दोहराना।',
          ],
        },
        activities: {
          en: [
            'Tabletop mini science gallery using clay models, leaf charts, and bottle setups.',
            'Peer Q&A circle answering Friday’s curiosity questions.',
          ],
          hi: [
            'चिकनी मिट्टी के मॉडल, पत्तों के चार्ट और बोतल प्रयोगों की कक्षा विज्ञान प्रदर्शनी।',
            'शुक्रवार को लाए गए जिज्ञासा प्रश्नों पर सामूहिक प्रश्नोत्तर।',
          ],
        },
        teachingAids: {
          en: ['Clay models', 'Bottle experiment kit', 'Leaf specimens'],
          hi: ['मिट्टी के मॉडल', 'बोतल प्रयोग सामग्री', 'पत्तों के नमूने'],
        },
        assessment: {
          en: 'Update class comprehension and engagement feedback in GramSchool Flow.',
          hi: 'ग्रामस्कूल फ़्लो में कक्षा की समझ व सहभागिता का साप्ताहिक फ़ीडबैक दर्ज करें।',
        },
        homework: {
          en: 'Share your science drawing or clay model with your family.',
          hi: 'अपना विज्ञान चित्र या मिट्टी का मॉडल परिवार के साथ साझा करें।',
        },
      },
    ],
    evs: [
      {
        topic: {
          en: `${unitEn}: Exploring Our Village & Community Helpers`,
          hi: `${unitHi}: हमारा गाँव और सामुदायिक सहयोगी`,
        },
        objectives: {
          en: [
            `Connect ${unitEn} to familiar people, places, and natural resources in the village.`,
            'Develop respect for farmers, artisans, health workers, and teachers.',
          ],
          hi: [
            `${unitHi} को गाँव के लोगों, स्थानों और प्राकृतिक संसाधनों से जोड़ना।`,
            'किसानों, कारीगरों, स्वास्थ्य कर्मियों और शिक्षकों के प्रति सम्मान विकसित करना।',
          ],
        },
        activities: {
          en: [
            'Draw a simple village map on the courtyard floor with chalk showing school, pond, fields, and handpump.',
            'Students name 5 community helpers and describe the tools they use.',
          ],
          hi: [
            'आँगन के फ़र्श पर चाक से गाँव का नक्शा बनाकर स्कूल, तालाब, खेत और हैंडपंप दिखाना।',
            'बच्चे 5 सामुदायिक सहयोगियों के नाम और उनके औज़ारों का वर्णन करेंगे।',
          ],
        },
        teachingAids: {
          en: ['Floor chalk', 'Pebbles for map markers', 'Picture cards'],
          hi: ['फ़र्श चाक', 'नक्शे के निशान हेतु कंकड़', 'चित्र कार्ड'],
        },
        assessment: {
          en: 'Oral check: Ask each child one way we depend on local helpers.',
          hi: 'मौखिक जाँच: प्रत्येक बच्चे से पूछें कि हम स्थानीय सहयोगियों पर कैसे निर्भर हैं।',
        },
        homework: {
          en: 'Talk to one elder or artisan in your lane and learn one fact about their work.',
          hi: 'मोहल्ले के किसी बुजुर्ग या कारीगर से उनके काम के बारे में एक बात जानकर लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Leaf Flashcards & Plant-Animal Sorting`,
          hi: `${unitHi}: पत्तों के फ़्लैशकार्ड और जीव-जगत वर्गीकरण`,
        },
        objectives: {
          en: [
            'Classify local plants, crops, and animals by habitat, food, or use.',
            'Build bilingual nature vocabulary using fallen leaves and seeds.',
          ],
          hi: [
            'स्थानीय पौधों, फसलों और जीव-जंतुओं को आवास, भोजन व उपयोग के आधार पर वर्गीकृत करना।',
            'गिरे पत्तों और बीजों से द्विभाषी प्रकृति शब्दावली बढ़ाना।',
          ],
        },
        activities: {
          en: [
            'Create leaf flashcards (Neem, Peepal, Mango, Tulsi) and identify shape and medicinal/food value.',
            'Sorting hoops drawn with chalk: Domestic vs Wild / Kharif vs Rabi crops.',
          ],
          hi: [
            'नीम, पीपल, आम, तुलसी के पत्तों के फ़्लैशकार्ड बनाकर उनके आकार व उपयोग पहचानना।',
            'चाक से बने गोलों में पालतू बनाम जंगली जीव तथा खरीफ़ बनाम रबी फसलों का वर्गीकरण।',
          ],
        },
        teachingAids: {
          en: ['Assorted fallen leaves', 'Grain/seed packets', 'Chalk & slate'],
          hi: ['विभिन्न गिरे पत्ते', 'अनाज/बीज के नमूने', 'स्लेट और चाक'],
        },
        assessment: {
          en: 'Hold up 4 leaves/seeds and check rapid group identification.',
          hi: '4 पत्ते/बीज दिखाकर समूह में त्वरित पहचान जाँचें।',
        },
        homework: {
          en: 'Collect 3 different fallen leaves and press them inside your notebook.',
          hi: '3 अलग-अलग गिरे पत्ते इकट्ठा कर अपनी कॉपी में दबाकर लाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Clean Water, Hygiene & Waste Separation`,
          hi: `${unitHi}: स्वच्छ जल, स्वास्थ्य और कचरा पृथक्करण`,
        },
        objectives: {
          en: [
            'Demonstrate proper handwashing steps and safe drinking-water handling.',
            'Separate wet compostable waste (गीला कचरा) from dry waste (सूखा कचरा).',
          ],
          hi: [
            'हाथ धोने के सही चरण और पीने के पानी के सुरक्षित रख-रखाव का प्रदर्शन करना।',
            'गीले खाद बनने वाले कचरे और सूखे कचरे को अलग-अलग पहचानना।',
          ],
        },
        activities: {
          en: [
            'Live 6-step handwashing drill near the school handpump.',
            'Two-bin sorting game using dry leaves, fruit peels, wrappers, and twigs.',
          ],
          hi: [
            'स्कूल के हैंडपंप के पास हाथ धोने के 6 चरणों का व्यावहारिक अभ्यास।',
            'सूखे पत्ते, छिलके, कागज़ व प्लास्टिक रैपर से दो-डिब्बा कचरा पृथक्करण खेल।',
          ],
        },
        teachingAids: {
          en: ['Soap & water bucket', 'Two labeled baskets', 'Dry leaves & waste props'],
          hi: ['साबुन व पानी की बाल्टी', 'दो नामांकित टोकरियाँ', 'सूखे पत्ते व नमूने'],
        },
        assessment: {
          en: 'Students demonstrate all 6 handwashing steps accurately in pairs.',
          hi: 'छात्र जोड़ी में हाथ धोने के सभी 6 चरण सही क्रम में करके दिखाएँ।',
        },
        homework: {
          en: 'Help separate kitchen peel waste for compost/plants at home.',
          hi: 'घर में रसोई के छिलकों को पौधों/खाद के लिए अलग रखने में मदद करें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Seasons, Festivals & Local Food Plates`,
          hi: `${unitHi}: ऋतुएँ, त्योहार और स्थानीय संतुलित थाली`,
        },
        objectives: {
          en: [
            'Understand how seasons shape clothing, water availability, and local food.',
            'Identify healthy items on a rural balanced plate (roti, dal, saag, seasonal fruit).',
          ],
          hi: [
            'समझना कि मौसम हमारे पहनावे, पानी की उपलब्धता और स्थानीय भोजन को कैसे प्रभावित करता है।',
            'संतुलित ग्रामीण थाली (रोटी, दाल, साग, मौसमी फल) के पोषक तत्व जानना।',
          ],
        },
        activities: {
          en: [
            'Draw a circular thali on slates and fill it with locally grown nutritious foods.',
            'Seasonal rhyme and dress-up discussion for Summer, Monsoon, and Winter.',
          ],
          hi: [
            'स्लेट पर गोल थाली बनाकर उसमें गाँव में उगने वाले पौष्टिक भोजन के चित्र व नाम लिखना।',
            'गर्मी, बरसात और सर्दी के मौसम से जुड़ी कविता और पहनावे पर चर्चा।',
          ],
        },
        teachingAids: {
          en: ['Slates & chalk', 'Local pulses/vegetables', 'Season picture strip'],
          hi: ['स्लेट और चाक', 'स्थानीय दाल/सब्ज़ी नमूने', 'मौसम चित्र पट्टी'],
        },
        assessment: {
          en: 'Check each student’s slate thali for at least 3 food groups.',
          hi: 'प्रत्येक छात्र की स्लेट थाली में कम-से-कम 3 खाद्य समूहों की उपस्थिति जाँचें।',
        },
        homework: {
          en: 'List what was cooked at home today and identify which crop it came from.',
          hi: 'आज घर में क्या बना और वह किस फसल से आया, कॉपी में लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Field Observation & Oral Quiz`,
          hi: `${unitHi}: परिवेश अवलोकन और मौखिक प्रश्नोत्तरी`,
        },
        objectives: {
          en: [
            `Synthesize weekly learning of ${unitEn} through observation checklists.`,
            'Practice articulating environmental care ideas clearly.',
          ],
          hi: [
            `अवलोकन सूची की सहायता से ${unitHi} की साप्ताहिक सीख को समेकित करना।`,
            'पर्यावरण संरक्षण के विचारों को स्पष्ट रूप से व्यक्त करना।',
          ],
        },
        activities: {
          en: [
            'Team riddle round ("Who am I?": Neem, River, Farmer, Sun).',
            'Short 4-question oral and picture-labeling check.',
          ],
          hi: [
            'समूह पहेली दौर ("मैं कौन हूँ?": नीम, नदी, किसान, सूरज)।',
            '4 छोटे प्रश्नों की मौखिक और चित्र-नामांकन जाँच।',
          ],
        },
        teachingAids: {
          en: ['Riddle cards', 'Slates & chalk', 'Leaf flashcards'],
          hi: ['पहेली कार्ड', 'स्लेट और चाक', 'पत्तों के फ़्लैशकार्ड'],
        },
        assessment: {
          en: 'Note participation of quiet learners during team riddles.',
          hi: 'पहेली दौर के दौरान शांत रहने वाले बच्चों की सहभागिता दर्ज करें।',
        },
        homework: {
          en: 'Water one tree or sapling near your home.',
          hi: 'अपने घर के पास लगे एक पेड़ या पौधे को पानी दें।',
        },
      },
      {
        topic: {
          en: `Saturday Prakriti Sabha: Nature Scrapbook & Pledge (${unitEn})`,
          hi: `शनिवार प्रकृति सभा: प्रकृति एल्बम व हरित संकल्प (${unitHi})`,
        },
        objectives: {
          en: [
            'Showcase pressed leaves, village maps, and clean-habit posters.',
            'Reinforce joyful stewardship of the village environment.',
          ],
          hi: [
            'दबाए गए पत्तों, गाँव के नक्शे और स्वच्छता पोस्टर की कक्षा प्रदर्शनी लगाना।',
            'गाँव के पर्यावरण की रक्षा के लिए आनंदपूर्ण संकल्प लेना।',
          ],
        },
        activities: {
          en: [
            'Paste week’s pressed leaves onto a shared class nature chart.',
            'Collective Green Pledge in Hindi and English.',
          ],
          hi: [
            'सप्ताह में इकट्ठे किए पत्तों को साझा कक्षा प्रकृति चार्ट पर चिपकाना।',
            'हिन्दी और अंग्रेज़ी में सामूहिक हरित संकल्प।',
          ],
        },
        teachingAids: {
          en: ['Pressed leaves', 'Recycled chart paper', 'Homemade wheat-flour paste'],
          hi: ['दबाए हुए पत्ते', 'पुराना चार्ट पेपर', 'आटे की लेई'],
        },
        assessment: {
          en: 'Submit weekly EVS feedback entry in GramSchool Flow.',
          hi: 'ग्रामस्कूल फ़्लो में पर्यावरण अध्ययन का साप्ताहिक फ़ीडबैक दर्ज करें।',
        },
        homework: {
          en: 'Share your green pledge with family members.',
          hi: 'अपना हरित संकल्प परिवार के सदस्यों को सुनाएँ।',
        },
      },
    ],
    english: [
      {
        topic: {
          en: `${unitEn}: Phonics Sounds & Bilingual Greetings`,
          hi: `${unitHi}: फ़ोनिक्स ध्वनियाँ और द्विभाषी अभिवादन`,
        },
        objectives: {
          en: [
            `Build confidence speaking everyday greetings and key sounds in ${unitEn} without fear.`,
            'Link English letter sounds with familiar Hindi sound cues.',
          ],
          hi: [
            `बिना झिझक ${unitHi} में दैनिक अभिवादन और मुख्य ध्वनियाँ बोलने का आत्मविश्वास बनाना।`,
            'अंग्रेज़ी अक्षर ध्वनियों को परिचित हिन्दी ध्वनियों से जोड़ना।',
          ],
        },
        activities: {
          en: [
            'Morning greeting circle: "Good morning! How are you?" -> "I am fine, thank you!"',
            'Chalk sound hop: Jump on B, M, S, T chalk circles while saying words (Ball, Mango, Sun, Tree).',
          ],
          hi: [
            'सुबह का अभिवादन घेरा: "Good morning! How are you?" — "I am fine, thank you!"',
            'चाक ध्वनि कूद: B, M, S, T के गोलों में कूदकर Ball, Mango, Sun, Tree बोलना।',
          ],
        },
        teachingAids: {
          en: ['Courtyard chalk', 'Letter flashcards', 'Classroom objects'],
          hi: ['आँगन का चाक', 'अक्षर फ़्लैशकार्ड', 'कक्षा की वस्तुएँ'],
        },
        assessment: {
          en: 'Each child greets a peer and names 2 classroom objects in English.',
          hi: 'प्रत्येक बच्चा साथी का अभिवादन करे और कक्षा की 2 वस्तुओं के नाम अंग्रेज़ी में बोले।',
        },
        homework: {
          en: 'Greet one family member in English and teach them one word.',
          hi: 'घर में किसी एक सदस्य को अंग्रेज़ी में नमस्ते कहें और एक नया शब्द सिखाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Action Verbs via Total Physical Response (TPR)`,
          hi: `${unitHi}: अभिनय गतिविधि द्वारा क्रिया शब्द (Action Verbs)`,
        },
        objectives: {
          en: [
            'Understand and perform 8–10 action verbs (stand, sit, clap, read, jump, water, write).',
            'Respond physically to simple 2-word English instructions.',
          ],
          hi: [
            '8–10 अंग्रेज़ी क्रिया शब्दों (stand, sit, clap, read, jump आदि) को समझना और अभिनय करना।',
            'सरल 2-शब्दों वाले अंग्रेज़ी निर्देशों का तुरंत पालन करना।',
          ],
        },
        activities: {
          en: [
            '"Teacher Says" movement game in courtyard using action verbs.',
            'Match bilingual action slips (Jump / कूदना, Read / पढ़ना) in pairs.',
          ],
          hi: [
            'आँगन में "Teacher Says" खेल द्वारा क्रिया शब्दों का अभ्यास।',
            'जोड़ी में द्विभाषी क्रिया पर्चियाँ मिलाना (Jump / कूदना, Read / पढ़ना)।',
          ],
        },
        teachingAids: {
          en: ['Bilingual word slips', 'Chalk', 'Slate'],
          hi: ['द्विभाषी शब्द पर्चियाँ', 'चाक', 'स्लेट'],
        },
        assessment: {
          en: 'Call out 5 commands at random and check instant comprehension.',
          hi: 'अचानक 5 निर्देश बोलकर बच्चों की त्वरित समझ जाँचें।',
        },
        homework: {
          en: 'Draw stick figures for 3 action words on your slate or notebook.',
          hi: 'कॉपी में 3 क्रिया शब्दों के सरल स्टिक-चित्र बनाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Naming Things Around My School & Village`,
          hi: `${unitHi}: स्कूल और गाँव के आसपास की वस्तुओं के नाम`,
        },
        objectives: {
          en: [
            'Build 12-word sight vocabulary of village/classroom nouns using real objects.',
            'Use "This is a..." and "That is a..." naturally.',
          ],
          hi: [
            'वास्तविक वस्तुओं से गाँव और कक्षा के 12 अंग्रेज़ी नामों की पहचान बनाना।',
            '"This is a..." और "That is a..." का स्वाभाविक प्रयोग सीखना।',
          ],
        },
        activities: {
          en: [
            'Label 8 classroom items with paper/leaf tags (Door, Chalk, Mat, Book, Tree, Water).',
            'Point-and-say circle passing a pebble while saying "This is a book / That is a tree."',
          ],
          hi: [
            'कक्षा की 8 वस्तुओं पर कागज़/पत्तों के टैग चिपकाना (Door, Chalk, Mat, Book आदि)।',
            'कंकड़ घुमाते हुए "This is a book / That is a tree" बोलने का खेल।',
          ],
        },
        teachingAids: {
          en: ['Leaf/paper labels', 'Pebble', 'Classroom props'],
          hi: ['पत्ते/कागज़ के लेबल', 'कंकड़', 'कक्षा की वस्तुएँ'],
        },
        assessment: {
          en: 'Students point to 3 labeled items and speak a full sentence.',
          hi: 'छात्र 3 नामांकित वस्तुओं की ओर इशारा कर पूरा वाक्य बोलेंगे।',
        },
        homework: {
          en: 'Write 4 "This is a..." sentences about things at home.',
          hi: 'घर की वस्तुओं पर 4 "This is a..." वाक्य लिखें।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Picture Story & Sight Words`,
          hi: `${unitHi}: चित्र कथा और दृष्टि शब्द (Sight Words)`,
        },
        objectives: {
          en: [
            'Read high-frequency sight words (the, is, in, on, and, my) inside short sentences.',
            'Sequence 4 simple picture panels into a short oral story.',
          ],
          hi: [
            'छोटे वाक्यों में सामान्य अंग्रेज़ी शब्दों (the, is, in, on, and, my) को तुरंत पहचानना।',
            '4 सरल चित्रों को क्रम में रखकर छोटी कहानी सुनाना।',
          ],
        },
        activities: {
          en: [
            'Blackboard stick-figure 4-panel story (The Crow and the Pitcher / Village Morning).',
            'Sight-word slap game on the blackboard with a rolled paper stick.',
          ],
          hi: [
            'श्यामपट्ट पर 4 चित्रों की सरल कहानी (प्यासा कौवा / गाँव की सुबह)।',
            'कागज़ की छड़ी से श्यामपट्ट पर बोले गए sight word को छूने का खेल।',
          ],
        },
        teachingAids: {
          en: ['Chalkboard drawings', 'Sight-word flashcards', 'Rolled paper pointer'],
          hi: ['श्यामपट्ट चित्र', 'फ़्लैशकार्ड', 'कागज़ की छड़ी'],
        },
        assessment: {
          en: 'Read a 3-sentence micro-story together and ask 2 simple questions.',
          hi: '3 वाक्यों की छोटी कहानी पढ़वाकर 2 सरल प्रश्न पूछें।',
        },
        homework: {
          en: 'Circle 5 sight words in an old textbook page or copy.',
          hi: 'पुरानी किताब के एक पन्ने में 5 सामान्य शब्दों पर गोला लगाएँ।',
        },
      },
      {
        topic: {
          en: `${unitEn}: Guided Sentence Frames & Dictation`,
          hi: `${unitHi}: वाक्य ढाँचे और सरल श्रुतलेख`,
        },
        objectives: {
          en: [
            'Write 3–4 simple guided sentences using "My name is...", "I live in...", "I like...".',
            'Practice neat four-line or slate handwriting.',
          ],
          hi: [
            '"My name is...", "I live in...", "I like..." की सहायता से 3–4 सरल वाक्य लिखना।',
            'स्लेट/कॉपी पर साफ़ और सुंदर लेखन का अभ्यास।',
          ],
        },
        activities: {
          en: [
            'Fill-in-the-blank sentence frame strip on the blackboard.',
            'Friendly 5-word spelling check on slates with peer checking.',
          ],
          hi: [
            'श्यामपट्ट पर रिक्त स्थान वाले वाक्य ढाँचों को पूरा करना।',
            'स्लेट पर 5 सरल शब्दों का मित्रवत श्रुतलेख।',
          ],
        },
        teachingAids: {
          en: ['Slates & chalk', 'Sentence frame chart'],
          hi: ['स्लेट और चाक', 'वाक्य ढाँचा चार्ट'],
        },
        assessment: {
          en: 'Check 3 self-introduction sentences written by each learner.',
          hi: 'प्रत्येक छात्र द्वारा लिखे गए 3 परिचय वाक्यों की जाँच करें।',
        },
        homework: {
          en: 'Practice reading your 3 "About Me" sentences aloud twice.',
          hi: 'अपने लिखे 3 "About Me" वाक्यों को घर पर दो बार पढ़कर सुनाएँ।',
        },
      },
      {
        topic: {
          en: `Saturday English Storytelling Circle & Rhyme Day (${unitEn})`,
          hi: `शनिवार अंग्रेज़ी कहानी घेरा व कविता दिवस (${unitHi})`,
        },
        objectives: {
          en: [
            'Speak 3–4 sentences confidently in front of peers.',
            'Revise weekly vocabulary through rhymes and dialogue pairs.',
          ],
          hi: [
            'साथियों के सामने आत्मविश्वास से 3–4 अंग्रेज़ी वाक्य बोलना।',
            'कविता और संवाद जोड़ी के ज़रिए साप्ताहिक शब्दों को दोहराना।',
          ],
        },
        activities: {
          en: [
            'Pair dialogue corner: Greeting + introducing oneself + naming a favorite fruit/crop.',
            'Choral action rhyme with claps.',
          ],
          hi: [
            'संवाद कोना: अभिवादन + अपना परिचय + पसंदीदा फल/फसल का नाम बताना।',
            'तालियों के साथ सामूहिक अंग्रेज़ी कविता।',
          ],
        },
        teachingAids: {
          en: ['Flashcard basket', 'Courtyard mat'],
          hi: ['फ़्लैशकार्ड टोकरी', 'आँगन की दरी'],
        },
        assessment: {
          en: 'Log weekly English engagement & comprehension feedback in GramSchool Flow.',
          hi: 'ग्रामस्कूल फ़्लो में अंग्रेज़ी की साप्ताहिक समझ व सहभागिता दर्ज करें।',
        },
        homework: {
          en: 'Teach one English rhyme line to a younger sibling.',
          hi: 'छोटे भाई-बहन को अंग्रेज़ी कविता की एक पंक्ति सिखाएँ।',
        },
      },
    ],
  };
}

function buildGenericTemplates(subject, unitEn, unitHi, focusNotes) {
  const subjEn = subject?.en || 'General Studies';
  const subjHi = subject?.hi || 'सामान्य अध्ययन';
  const noteSuffix = focusNotes ? ` — ${focusNotes}` : '';

  const stages = [
    {
      en: `${unitEn}: Concrete Introduction with Local Props${noteSuffix}`,
      hi: `${unitHi}: स्थानीय सामग्री से सरल परिचय${noteSuffix}`,
      actEn: [`Introduce ${subjEn} concept using pebbles, leaves, and oral village examples.`, 'Group observation and slate sketching.'],
      actHi: [`कंकड़, पत्तों और गाँव के उदाहरणों से ${subjHi} की अवधारणा समझाना।`, 'समूह अवलोकन और स्लेट पर चित्र बनाना।'],
      aidsEn: ['Pebbles', 'Leaf flashcards', 'Slate & chalk'],
      aidsHi: ['कंकड़', 'पत्तों के फ़्लैशकार्ड', 'स्लेट और चाक'],
    },
    {
      en: `${unitEn}: Guided Practice & Blackboard Mapping`,
      hi: `${unitHi}: निर्देशित अभ्यास और श्यामपट्ट मानचित्रण`,
      actEn: ['Collaborative blackboard diagramming from student responses.', 'Pair slate exercises with peer checking.'],
      actHi: ['बच्चों के उत्तरों से श्यामपट्ट पर मुख्य बिंदुओं का मानचित्र बनाना।', 'जोड़ी में स्लेट अभ्यास और आपसी जाँच।'],
      aidsEn: ['Blackboard & chalk', 'Recycled paper strips'],
      aidsHi: ['श्यामपट्ट और चाक', 'पुराने कागज़ की पट्टियाँ'],
    },
    {
      en: `${unitEn}: Hands-On Discovery & Village Link`,
      hi: `${unitHi}: करके सीखना और ग्रामीण जीवन से जुड़ाव`,
      actEn: ['Relate topic to farming, water, family, or local market scenarios.', 'Small-group roleplay or sorting game.'],
      actHi: ['विषय को खेती, जल, परिवार या हाट-बाज़ार से जोड़ना।', 'छोटे समूह में रोलप्ले या वर्गीकरण खेल।'],
      aidsEn: ['Tamarind seeds', 'Local props', 'Floor chalk'],
      aidsHi: ['इमली के बीज', 'स्थानीय वस्तुएँ', 'फ़र्श चाक'],
    },
    {
      en: `${unitEn}: Bilingual Vocabulary & Oral Expression`,
      hi: `${unitHi}: द्विभाषी शब्दावली और मौखिक अभिव्यक्ति`,
      actEn: ['Build 6 bilingual key terms on leaf/paper flashcards.', 'Students explain one concept aloud in their own words.'],
      actHi: ['पत्तों/कागज़ के फ़्लैशकार्ड पर 6 मुख्य शब्द लिखना।', 'छात्र अपने शब्दों में एक बिंदु समझाएँगे।'],
      aidsEn: ['Leaf flashcards', 'Notebook & pencil'],
      aidsHi: ['पत्तों के फ़्लैशकार्ड', 'कॉपी और पेंसिल'],
    },
    {
      en: `${unitEn}: Formative Check & Remedial Circle`,
      hi: `${unitHi}: रचनात्मक आकलन और सहारा समूह`,
      actEn: ['5-question slate exit check.', 'Support learners needing extra guided practice in small groups.'],
      actHi: ['5 प्रश्नों की स्लेट जाँच।', 'अतिरिक्त सहायता वाले बच्चों के साथ छोटा अभ्यास समूह।'],
      aidsEn: ['Slates & chalk', 'Practice cards'],
      aidsHi: ['स्लेट और चाक', 'अभ्यास कार्ड'],
    },
    {
      en: `Saturday Bal Sabha: Joyful Revision (${unitEn})`,
      hi: `शनिवार बाल सभा: आनंदपूर्ण पुनरावृत्ति (${unitHi})`,
      actEn: ['Team quiz and courtyard activity summarizing the week.', 'Showcase student drawings and models.'],
      actHi: ['सप्ताह के मुख्य बिंदुओं पर समूह प्रश्नोत्तरी और आँगन खेल।', 'छात्रों के चित्र व मॉडल का प्रदर्शन।'],
      aidsEn: ['Courtyard chalk', 'Student artifacts', 'Dari mat'],
      aidsHi: ['आँगन चाक', 'बच्चों के चित्र/मॉडल', 'दरी'],
    },
  ];

  return stages.map((stage) => ({
    topic: { en: stage.en, hi: stage.hi },
    objectives: {
      en: [`Build clear understanding of ${unitEn} (${subjEn}) using active rural methods.`],
      hi: [`सरल ग्रामीण गतिविधियों से ${unitHi} (${subjHi}) की स्पष्ट समझ विकसित करना।`],
    },
    activities: { en: stage.actEn, hi: stage.actHi },
    teachingAids: { en: stage.aidsEn, hi: stage.aidsHi },
    assessment: {
      en: 'Quick oral & slate check verifying participation across all grade levels.',
      hi: 'सभी बच्चों की सहभागिता सुनिश्चित करते हुए त्वरित मौखिक व स्लेट जाँच।',
    },
    homework: {
      en: 'Review today’s key terms and discuss one example at home.',
      hi: 'आज के मुख्य बिंदुओं को दोहराएँ और घर पर एक उदाहरण साझा करें।',
    },
  }));
}

/**
 * Generate a deterministic, realistic 6-day (Mon–Sat) bilingual rural NCERT/State lesson plan.
 * @param {{
 *   classRoom?: { name?: { en?: string, hi?: string }, grade?: number, isMultiGrade?: boolean, gradesCovered?: number[] },
 *   weekStartDate: string,
 *   subject: { en: string, hi: string },
 *   curriculumUnit?: { en?: string, hi?: string },
 *   focusNotes?: string,
 * }} params
 */
export function generateFallbackLessonPlan({
  classRoom,
  weekStartDate,
  subject,
  curriculumUnit,
  focusNotes = '',
}) {
  const unitEn = curriculumUnit?.en?.trim() || `${subject.en} Core Unit`;
  const unitHi = curriculumUnit?.hi?.trim() || `${subject.hi} मुख्य इकाई`;

  const track = resolveSubjectTrack(subject);
  const templates =
    track === 'general'
      ? buildGenericTemplates(subject, unitEn, unitHi, focusNotes)
      : getTrackTemplates(unitEn, unitHi, focusNotes)[track];

  const days = DAYS_META.map((meta, idx) => {
    const tpl = templates[idx];
    return {
      dayIndex: meta.dayIndex,
      dayName: meta.dayName,
      topic: tpl.topic,
      objectives: tpl.objectives,
      activities: tpl.activities,
      teachingAids: tpl.teachingAids,
      assessment: tpl.assessment,
      homework: tpl.homework,
      multiGradeTip: buildMultiGradeGuidance(classRoom, meta.dayIndex),
      durationMinutes: meta.dayIndex === 6 ? 45 : 40,
    };
  });

  return {
    weekStartDate,
    subject: {
      en: subject.en.trim(),
      hi: subject.hi.trim(),
    },
    curriculumUnit: {
      en: unitEn,
      hi: unitHi,
    },
    focusNotes: focusNotes.trim(),
    days,
    generatedBy: 'template',
  };
}
