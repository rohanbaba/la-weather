/* Rimjhim. Live radar, HRRR radar forecast and GOES satellite with motion-tracked playback. */
const $ = id => document.getElementById(id), MIN = 6e4, HR = 36e5;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const read = k => { try { return localStorage.getItem('rimjhim.' + k); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem('rimjhim.' + k, v); return true; } catch (e) { return false; } };
let lang = read('lang') || (/^(hi|mr)\b/.exec(navigator.language) || ['en'])[0], unitPref = read('units') || '';
// Every phrase as [English, Hindi, Hinglish, Marathi].
const WORDS = {
  checking: ['Checking the next few hours', 'अगले कुछ घंटे देख रहे हैं', 'Agle kuch ghante dekh rahe hain', 'पुढचे काही तास पाहत आहोत'], wait: ['Loading', 'लोड हो रहा है', 'Load ho raha hai', 'लोड होत आहे'],
  dry6: ['Little or no rain for the next 6 hours', 'अगले 6 घंटे बारिश के आसार कम हैं', 'Agle 6 ghante baarish ke aasaar kam hain', 'पुढचे 6 तास पावसाची शक्यता कमी'],
  wetBreak: ['Raining, with a break in {d}', 'बारिश हो रही है, {d} में थमेगी', 'Baarish ho rahi hai, {d} mein thamegi', 'पाऊस सुरू आहे, {d} थांबेल'], wetAll: ['Raining for the next 6 hours', 'अगले 6 घंटे बारिश होती रहेगी', 'Agle 6 ghante baarish hoti rahegi', 'पुढचे 6 तास पाऊस सुरू राहील'],
  soon: ['Rain starts in {d}', '{d} में बारिश शुरू होगी', '{d} mein baarish shuru hogi', '{d} पाऊस सुरू होईल'], dMin: ['about {n} minutes', 'करीब {n} मिनट', 'Kareeb {n} minute', 'साधारण {n} मिनिटांत'], dHour: ['about an hour', 'करीब एक घंटे', 'Kareeb ek ghante', 'साधारण एका तासात'], dHours: ['about {n} hours', 'करीब {n} घंटे', 'Kareeb {n} ghante', 'साधारण {n} तासांत'],
  subTotal: ['About {a} by {t}, heaviest around {p}.', '{t} तक करीब {a} बारिश, सबसे तेज़ {p} के आसपास।', '{t} tak kareeb {a} baarish, sabse tez {p} ke aaspaas.', '{t} पर्यंत साधारण {a} पाऊस, सर्वात जोरदार {p} च्या सुमारास.'],
  subLight: ['Only light amounts expected by {t}. Brief showers can arrive sooner.', '{t} तक हल्की बारिश ही होगी। छोटी फुहारें पहले भी आ सकती हैं।', '{t} tak halki baarish hi hogi. Chhoti phuhaarein pehle bhi aa sakti hain.', '{t} पर्यंत हलका पाऊसच अपेक्षित आहे. छोट्या सरी आधीही येऊ शकतात.'],
  dryAll: ['Dry for the rest of today', 'आज बाकी दिन सूखा रहेगा', 'Aaj baaki din sookha rahega', 'आज उरलेला दिवस कोरडा राहील'], dryAllT: ['Dry all day tomorrow', 'कल दिन भर सूखा रहेगा', 'Kal din bhar sookha rahega', 'उद्या दिवसभर कोरडे राहील'],
  dryBest: ['Best dry window today: {a} to {b}', 'आज बाहर निकलने का सही समय: {a} से {b}', 'Aaj bahar nikalne ka sahi time: {a} se {b}', 'आज बाहेर पडायची चांगली वेळ: {a} ते {b}'], dryBestT: ['Best dry window tomorrow: {a} to {b}', 'कल बाहर निकलने का सही समय: {a} से {b}', 'Kal bahar nikalne ka sahi time: {a} se {b}', 'उद्या बाहेर पडायची चांगली वेळ: {a} ते {b}'],
  dryUntil: ['Best dry window is now, until {b}', 'अभी निकल जाइए, {b} तक सूखा है', 'Abhi nikal jaiye, {b} tak sookha hai', 'आत्ता निघा, {b} पर्यंत कोरडे आहे'], dryNone: ['No good dry window today', 'आज सूखा वक्त मिलना मुश्किल है', 'Aaj sookha time milna mushkil hai', 'आज कोरडी वेळ मिळणे कठीण'], dryNoneT: ['No good dry window tomorrow', 'कल सूखा वक्त मिलना मुश्किल है', 'Kal sookha time milna mushkil hai', 'उद्या कोरडी वेळ मिळणे कठीण'],
  chaiSoon: ['Good time to put the chai on', 'चाय चढ़ाने का सही वक्त है', 'Chai chadhane ka sahi time hai', 'चहा ठेवायची वेळ झाली'], chaiNow: ['It is chai and pakora weather', 'चाय-पकोड़े वाला मौसम है', 'Chai pakode wala mausam hai', 'चहा आणि भजीचे हवामान आहे'],
  cDry: ['Dry for 6 hours', '6 घंटे सूखा', '6 ghante sookha', '6 तास कोरडे'], cWet: ['Raining now', 'अभी बारिश', 'Abhi baarish', 'आत्ता पाऊस'], cMin: ['Rain in {n} min', '{n} मिनट में बारिश', '{n} min mein baarish', '{n} मिनिटांत पाऊस'], cHr: ['Rain in {n} h', '{n} घंटे में बारिश', '{n} ghante mein baarish', '{n} तासांत पाऊस'],
  myPlaces: ['My places', 'मेरी जगहें', 'Meri jagahein', 'माझी ठिकाणे'], myLoc: ['My location', 'मेरी लोकेशन', 'Meri location', 'माझे लोकेशन'], yours: ['Your location', 'आपकी लोकेशन', 'Aapki location', 'तुमचे लोकेशन'], yourNear: ['Your location, near {c}', 'आपकी लोकेशन, {c} के पास', 'Aapki location, {c} ke paas', 'तुमचे लोकेशन, {c} जवळ'],
  geo_idle: ['Tap to use', 'टैप करें', 'Tap karein', 'टॅप करा'], geo_asking: ['Allow location to use', 'लोकेशन की अनुमति दें', 'Location allow karein', 'लोकेशनची परवानगी द्या'], geo_denied: ['Turned off', 'बंद है', 'Band hai', 'बंद आहे'], geo_error: ['Could not find you. Try again', 'नहीं मिली। फिर कोशिश करें', 'Nahi mili. Phir try karein', 'सापडले नाही. पुन्हा प्रयत्न करा'], geo_none: ['Not available here', 'यहाँ उपलब्ध नहीं', 'Yahan available nahi', 'इथे उपलब्ध नाही'], geo_granted: ['Tap to use', 'टैप करें', 'Tap karein', 'टॅप करा'],
  edit: ['Edit', 'बदलें', 'Edit', 'बदला'], done: ['Done', 'हो गया', 'Ho gaya', 'झाले'], save: ['Save', 'सेव करें', 'Save', 'सेव्ह करा'], saved: ['Saved', 'सेव है', 'Saved', 'सेव्ह आहे'], share: ['Share', 'शेयर', 'Share', 'शेअर'], remove: ['Remove {c}', '{c} हटाएँ', '{c} hatayein', '{c} काढा'],
  copy: ['Copy link', 'लिंक कॉपी करें', 'Link copy karein', 'लिंक कॉपी करा'], copied: ['Copied', 'कॉपी हो गया', 'Copy ho gaya', 'कॉपी झाले'], more2: ['More options', 'और विकल्प', 'Aur options', 'आणखी पर्याय'], shareTail: ['See the rain live on Rimjhim', 'रिमझिम पर बारिश लाइव देखिए', 'Rimjhim par baarish live dekhiye', 'रिमझिमवर पाऊस लाइव्ह पाहा'],
  temp: ['Temperature', 'तापमान', 'Temperature', 'तापमान'], gusts: ['Wind gusts', 'हवा के झोंके', 'Hawa ke jhonke', 'वाऱ्याचे झोत'], rainHr: ['Rain that hour', 'उस घंटे बारिश', 'Us ghante baarish', 'त्या तासाचा पाऊस'],
  week: ['This week', 'इस हफ्ते', 'Is hafte', 'हा आठवडा'], totals: ['Rain totals', 'कुल बारिश', 'Kul baarish', 'एकूण पाऊस'], alerts: ['Alerts', 'चेतावनी', 'Alerts', 'इशारे'], noAlerts: ['No active alerts for this spot.', 'यहाँ कोई चेतावनी नहीं है।', 'Yahan koi alert nahi hai.', 'या ठिकाणी कोणताही इशारा नाही.'], alertsUS: ['Official alerts in this app cover the US only. For this place, check', 'इस ऐप में सरकारी चेतावनियाँ सिर्फ़ अमेरिका की हैं। इस जगह के लिए देखें', 'Is app mein sarkari alerts sirf US ke hain. Is jagah ke liye dekhein', 'या ॲपमधील सरकारी इशारे फक्त अमेरिकेसाठी आहेत. या ठिकाणासाठी पाहा'],
  until: ['until {t}', '{t} तक', '{t} tak', '{t} पर्यंत'], more: [', and {n} more', ', और {n}', ', aur {n}', ', आणि आणखी {n}'], today: ['Today', 'आज', 'Aaj', 'आज'],
  srcNWS: ['Official National Weather Service forecast, updated {t}.', 'अमेरिकी मौसम सेवा (NWS) का पूर्वानुमान, {t} पर अपडेट।', 'National Weather Service ka forecast, {t} par update.', 'अमेरिकन हवामान सेवेचा (NWS) अंदाज, {t} ला अपडेट.'], srcWorld: ['Forecast blended from global weather models by Open-Meteo.', 'Open-Meteo का पूर्वानुमान, दुनिया के मौसम मॉडल से।', 'Open-Meteo ka forecast, global weather models se.', 'Open-Meteo चा अंदाज, जागतिक हवामान मॉडेलवर आधारित.'],
  spread0: ['All {n} forecast models agree: little or no rain over the next 48 hours.', 'सभी {n} मौसम मॉडल सहमत हैं: अगले 48 घंटे बारिश न के बराबर।', 'Saare {n} weather models sehmat hain: agle 48 ghante baarish na ke barabar.', 'सर्व {n} हवामान मॉडेल सहमत: पुढचे 48 तास पाऊस जवळपास नाही.'],
  spread: ['{n} forecast models expect {a} to {b} {u} over the next 48 hours. The wider the gap, the less certain it is.', '{n} मौसम मॉडल अगले 48 घंटों में {a} से {b} {u} बारिश बता रहे हैं। जितना बड़ा फर्क, उतना कम भरोसा।', '{n} weather models agle 48 ghante mein {a} se {b} {u} baarish bata rahe hain. Jitna bada farak, utna kam bharosa.', '{n} हवामान मॉडेल पुढच्या 48 तासांत {a} ते {b} {u} पाऊस सांगतात. फरक जितका मोठा, तितकी खात्री कमी.'], inches: ['inches', 'इंच', 'inch', 'इंच'],
  rain: ['Rain', 'बारिश', 'Baarish', 'पाऊस'], clouds: ['Clouds', 'बादल', 'Baadal', 'ढग'], photo: ['Satellite', 'सैटेलाइट', 'Satellite', 'सॅटेलाइट'], options: ['Options', 'विकल्प', 'Options', 'पर्याय'],
  labels: ['City labels', 'शहरों पर दिखाएँ', 'Shehron par dikhayein', 'शहरांवर दाखवा'], off: ['Off', 'बंद', 'Off', 'बंद'], style: ['Map style', 'नक्शे का रंग', 'Map style', 'नकाशाचा रंग'], dark: ['Dark', 'गहरा', 'Dark', 'गडद'], lightM: ['Light', 'हल्का', 'Light', 'फिकट'], satM: ['Satellite map', 'सैटेलाइट नक्शा', 'Satellite map', 'सॅटेलाइट नकाशा'], windF: ['Show wind flow', 'हवा का बहाव दिखाएँ', 'Hawa ka bahaav dikhayein', 'वाऱ्याचा प्रवाह दाखवा'],
  language: ['Language', 'भाषा', 'Bhasha', 'भाषा'], units: ['Units', 'इकाई', 'Units', 'एकके'], auto: ['Match the place', 'जगह के हिसाब से', 'Jagah ke hisaab se', 'ठिकाणानुसार'], install: ['Add to home screen', 'होम स्क्रीन पर जोड़ें', 'Home screen par jodein', 'होम स्क्रीनवर जोडा'], ios: ['To install: tap Share in Safari, then Add to Home Screen.', 'इंस्टॉल के लिए: Safari में Share, फिर Add to Home Screen दबाएँ।', 'Install ke liye: Safari mein Share, phir Add to Home Screen dabayein.', 'इंस्टॉल करण्यासाठी: Safari मध्ये Share, मग Add to Home Screen दाबा.'],
  h6: ['6 hours', '6 घंटे', '6 ghante', '6 तास'], h15: ['15 hours', '15 घंटे', '15 ghante', '15 तास'], now: ['Now', 'अभी', 'Abhi', 'आत्ता'], ahead: ['Forecast, in {s}', 'पूर्वानुमान, {s} बाद', 'Forecast, {s} baad', 'अंदाज, {s} नंतर'], ago: ['Measured, {s} ago', 'असली रडार, {s} पहले', 'Asli radar, {s} pehle', 'खरे रडार, {s} आधी'], h: ['h', 'घं', 'h', 'ता'], min: ['min', 'मि', 'min', 'मि'],
  here0: ['Dry at your spot', 'आपके यहाँ सूखा', 'Aapke yahan sookha', 'तुमच्याकडे कोरडे'], here1: ['Light rain at your spot', 'आपके यहाँ हल्की बारिश', 'Aapke yahan halki baarish', 'तुमच्याकडे हलका पाऊस'], here2: ['Moderate rain at your spot', 'आपके यहाँ अच्छी बारिश', 'Aapke yahan achhi baarish', 'तुमच्याकडे मध्यम पाऊस'], here3: ['Heavy rain at your spot', 'आपके यहाँ तेज़ बारिश', 'Aapke yahan tez baarish', 'तुमच्याकडे जोरदार पाऊस'], here4: ['Very heavy rain at your spot', 'आपके यहाँ बहुत तेज़ बारिश', 'Aapke yahan bahut tez baarish', 'तुमच्याकडे अति जोरदार पाऊस'],
  light: ['Light', 'हल्की', 'Halki', 'हलका'], moderate: ['Moderate', 'मध्यम', 'Medium', 'मध्यम'], heavy: ['Heavy', 'तेज़', 'Tez', 'जोरदार'], lowC: ['Low clouds', 'नीचे बादल', 'Neeche baadal', 'खालचे ढग'], highC: ['High storm clouds', 'ऊँचे तूफानी बादल', 'Oonche toofani baadal', 'उंच वादळी ढग'],
  n_radar: ['rain radar', 'बारिश का रडार', 'baarish ka radar', 'पावसाचे रडार'], n_ir: ['clouds', 'बादल', 'baadal', 'ढग'], n_geo: ['satellite view', 'सैटेलाइट व्यू', 'satellite view', 'सॅटेलाइट व्ह्यू'],
  loading: ['Loading {what}', '{what} लोड हो रहा है', '{what} load ho raha hai', '{what} लोड होत आहे'], finding: ['Finding the latest images', 'ताज़ा तस्वीरें ढूँढ रहे हैं', 'Taaza images dhoondh rahe hain', 'ताजी चित्रे शोधत आहोत'], frames: ['{n} of {total} frames', '{total} में से {n} फ्रेम', '{total} mein se {n} frames', '{total} पैकी {n} फ्रेम'], rest: ['Playing while the rest loads, {pct}%', 'बाकी लोड हो रहा है, {pct}%', 'Baaki load ho raha hai, {pct}%', 'बाकीचे लोड होत आहे, {pct}%'],
  feedDown: ['The {what} feed is not answering', '{what} अभी नहीं मिल रहा', '{what} abhi nahi mil raha', '{what} सध्या मिळत नाही'], feedDown2: ['Try again in a minute, or pick another layer.', 'एक मिनट बाद फिर कोशिश करें, या दूसरी लेयर चुनें।', 'Ek minute baad phir try karein, ya doosri layer chunein.', 'एका मिनिटाने पुन्हा प्रयत्न करा, किंवा दुसरा लेयर निवडा.'], noCover: ['No {what} for this part of the world', 'इस इलाके के लिए {what} उपलब्ध नहीं', 'Is ilaake ke liye {what} available nahi', 'या भागासाठी {what} उपलब्ध नाही'], noCover2: ['Rain and Clouds both work here.', 'यहाँ बारिश और बादल दोनों चलते हैं।', 'Yahan Baarish aur Baadal dono chalte hain.', 'इथे पाऊस आणि ढग दोन्ही चालतात.'], again: ['Try again', 'फिर कोशिश करें', 'Phir try karein', 'पुन्हा प्रयत्न करा'],
  noteWorld: ['Future rain is less detailed outside the US', 'अमेरिका के बाहर आगे की बारिश कम बारीकी से दिखती है', 'US ke bahar aage ki baarish kam detail mein dikhti hai', 'अमेरिकेबाहेर पुढचा पाऊस कमी बारकाईने दिसतो'], noteHour: ['Satellite pictures here are about an hour old', 'यहाँ की सैटेलाइट तस्वीरें करीब एक घंटा पुरानी हैं', 'Yahan ki satellite images kareeb ek ghanta purani hain', 'इथली सॅटेलाइट चित्रे सुमारे एक तास जुनी आहेत'],
  noteNoFuture: ['Forecast radar is not answering. Showing past radar only.', 'आगे का रडार नहीं मिल रहा। सिर्फ़ पिछला रडार दिख रहा है।', 'Aage ka radar nahi mil raha. Sirf pichla radar dikh raha hai.', 'पुढचे रडार मिळत नाही. फक्त मागचे रडार दिसत आहे.'],
  windDown: ['Wind data is not answering right now.', 'हवा का डेटा अभी नहीं मिल रहा।', 'Hawa ka data abhi nahi mil raha.', 'वाऱ्याची माहिती सध्या मिळत नाही.'], shortDown: ['The short-range forecast is not answering', 'पूर्वानुमान अभी नहीं मिल रहा', 'Forecast abhi nahi mil raha', 'अंदाज सध्या मिळत नाही'], modelsDown: ['The model comparison is not answering.', 'मॉडल की तुलना अभी नहीं मिल रही।', 'Model comparison abhi nahi mil raha.', 'मॉडेलची तुलना सध्या मिळत नाही.'], alertsDown: ['Alerts did not load. Check weather.gov directly.', 'चेतावनी लोड नहीं हुई। सीधे weather.gov देखें।', 'Alerts load nahi hue. Seedhe weather.gov dekhein.', 'इशारे लोड झाले नाहीत. थेट weather.gov पाहा.'], daysDown: ['The forecast did not load. Try again in a minute.', 'पूर्वानुमान लोड नहीं हुआ। एक मिनट बाद फिर कोशिश करें।', 'Forecast load nahi hua. Ek minute baad phir try karein.', 'अंदाज लोड झाला नाही. एका मिनिटाने पुन्हा प्रयत्न करा.'],
  search: ['Search city or postal code', 'शहर या पिन कोड खोजें', 'Shehar ya PIN code khojein', 'शहर किंवा पिन कोड शोधा'], noMatch: ['No city matches that. Try another spelling.', 'ऐसा कोई शहर नहीं मिला। दूसरी स्पेलिंग आज़माएँ।', 'Aisa koi shehar nahi mila. Doosri spelling try karein.', 'असे शहर सापडले नाही. वेगळे स्पेलिंग वापरून पाहा.'], searchDown: ['Search is not answering. Try again in a moment.', 'खोज अभी नहीं चल रही। थोड़ी देर में फिर कोशिश करें।', 'Search abhi nahi chal raha. Thodi der mein phir try karein.', 'शोध सध्या चालत नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.'], typeCity: ['Type a city or postal code.', 'शहर का नाम या पिन कोड लिखें।', 'Shehar ka naam ya PIN code likhein.', 'शहराचे नाव किंवा पिन कोड लिहा.'], max: ['You can save up to {n} places. Remove one first.', 'आप {n} जगहें सेव कर सकते हैं। पहले एक हटाएँ।', 'Aap {n} jagahein save kar sakte hain. Pehle ek hatayein.', 'तुम्ही {n} ठिकाणे सेव्ह करू शकता. आधी एक काढा.'], noStore: ['This browser is not letting the app save places.', 'यह ब्राउज़र जगहें सेव नहीं करने दे रहा।', 'Yeh browser jagahein save nahi karne de raha.', 'हा ब्राउझर ठिकाणे सेव्ह करू देत नाही.'],
  locBlocked: ['Location is blocked. Allow it from the icon next to the web address, or search for your city.', 'लोकेशन बंद है। वेब पते के पास वाले आइकन से चालू करें, या अपना शहर खोजें।', 'Location band hai. Web address ke paas wale icon se allow karein, ya apna shehar khojein.', 'लोकेशन बंद आहे. वेब पत्त्याजवळच्या आयकॉनमधून चालू करा, किंवा तुमचे शहर शोधा.'], locLost: ['Your location could not be found. Search for your city instead.', 'आपकी लोकेशन नहीं मिली। अपना शहर खोजें।', 'Aapki location nahi mili. Apna shehar khojein.', 'तुमचे लोकेशन सापडले नाही. तुमचे शहर शोधा.'],
  play: ['Play', 'चलाएँ', 'Play', 'चालू करा'], pause: ['Pause', 'रोकें', 'Pause', 'थांबवा'], soundOn: ['Turn on rain sound', 'बारिश की आवाज़ चालू करें', 'Baarish ki awaaz chalu karein', 'पावसाचा आवाज चालू करा'], soundOff: ['Turn off rain sound', 'बारिश की आवाज़ बंद करें', 'Baarish ki awaaz band karein', 'पावसाचा आवाज बंद करा'],
  noGL: ['The moving map needs graphics acceleration', 'नक्शे के लिए ग्राफिक्स एक्सेलरेशन चाहिए', 'Map ke liye graphics acceleration chahiye', 'नकाशासाठी ग्राफिक्स ॲक्सेलरेशन हवे'], noGL2: ['Turn it on in your browser settings, or try another browser. The forecast still works.', 'इसे ब्राउज़र सेटिंग में चालू करें, या दूसरा ब्राउज़र आज़माएँ। पूर्वानुमान फिर भी चलेगा।', 'Ise browser settings mein on karein, ya doosra browser try karein. Forecast phir bhi chalega.', 'ब्राउझर सेटिंगमध्ये ते चालू करा, किंवा दुसरा ब्राउझर वापरा. अंदाज तरीही चालेल.'],
  tagline: ['Tip Tip Barsa Pani', 'टिप टिप बरसा पानी', 'Tip Tip Barsa Pani', 'टिप टिप बरसा पानी'],
  foot1: ['Click anywhere on the map to check that spot. Past radar is measured. Future rain is a computer forecast and can be off by miles or hours. For safety decisions, follow your official weather service.', 'किसी भी जगह का हाल देखने के लिए नक्शे पर क्लिक करें। पिछला रडार असली नाप है। आगे की बारिश कंप्यूटर का अनुमान है, जो गलत भी हो सकता है। सुरक्षा के फैसलों के लिए सरकारी मौसम सेवा की सुनें।', 'Kisi bhi jagah ka haal dekhne ke liye map par click karein. Pichla radar asli hai. Aage ki baarish computer ka andaaza hai, jo galat bhi ho sakta hai. Safety ke faislon ke liye sarkari mausam seva ki sunein.', 'कोणत्याही जागेची माहिती पाहण्यासाठी नकाशावर क्लिक करा. मागचे रडार प्रत्यक्ष मोजलेले आहे. पुढचा पाऊस हा संगणकाचा अंदाज आहे आणि तो चुकू शकतो. सुरक्षेच्या निर्णयांसाठी सरकारी हवामान सेवेचे ऐका.'],
  foot2: ['Your places are saved only in this browser. Your location is rounded to about a kilometer and sent only to the weather and map services.', 'आपकी जगहें सिर्फ़ इसी ब्राउज़र में सेव होती हैं। आपकी लोकेशन करीब एक किलोमीटर तक गोल करके सिर्फ़ मौसम और नक्शे की सेवाओं को भेजी जाती है।', 'Aapki jagahein sirf isi browser mein save hoti hain. Aapki location kareeb ek kilometer tak round karke sirf weather aur map services ko bheji jaati hai.', 'तुमची ठिकाणे फक्त याच ब्राउझरमध्ये सेव्ह होतात. तुमचे लोकेशन सुमारे एक किलोमीटरपर्यंत गोल करून फक्त हवामान आणि नकाशा सेवांना पाठवले जाते.'],
  'w_Sunny': ['Sunny', 'धूप', 'Dhoop', 'ऊन'], 'w_Mostly sunny': ['Mostly sunny', 'ज़्यादातर धूप', 'Zyadatar dhoop', 'बहुतेक ऊन'], 'w_Partly cloudy': ['Partly cloudy', 'थोड़े बादल', 'Thode baadal', 'थोडे ढग'], 'w_Cloudy': ['Cloudy', 'बादल', 'Baadal', 'ढगाळ'], 'w_Fog': ['Fog', 'कोहरा', 'Kohra', 'धुके'], 'w_Drizzle': ['Drizzle', 'फुहार', 'Phuhaar', 'रिमझिम'], 'w_Rain': ['Rain', 'बारिश', 'Baarish', 'पाऊस'], 'w_Snow': ['Snow', 'बर्फबारी', 'Barfbaari', 'बर्फवृष्टी'], 'w_Rain showers': ['Rain showers', 'बौछारें', 'Bauchhaarein', 'पावसाच्या सरी'], 'w_Snow showers': ['Snow showers', 'बर्फ की बौछारें', 'Barf ki bauchhaarein', 'बर्फाच्या सरी'], 'w_Thunderstorms': ['Thunderstorms', 'गरज के साथ बारिश', 'Garaj ke saath baarish', 'मेघगर्जनेसह पाऊस'],
  chance: ['Chance of rain', 'बारिश की संभावना', 'Baarish ka chance', 'पावसाची शक्यता'], chanceAmt: ['Rain chance, {a}', 'संभावना, {a}', 'Chance, {a}', 'शक्यता, {a}'], subChance: ['Chance peaks at {p}%.', 'सबसे ज़्यादा संभावना {p}%।', 'Sabse zyada chance {p}%.', 'सर्वाधिक शक्यता {p}%.'], subSmall: ['Small chance of a shower in the next few hours, up to {p}%.', 'अगले कुछ घंटों में हल्की फुहार की थोड़ी संभावना, {p}% तक।', 'Agle kuch ghanton mein halki phuhaar ka thoda chance, {p}% tak.', 'पुढच्या काही तासांत हलक्या सरीची थोडी शक्यता, {p}% पर्यंत.'],
  photoMix: ['Live clouds over a sharper, older ground photo', 'ताज़ा बादल, नीचे ज़मीन की पुरानी साफ़ तस्वीर', 'Taaza baadal, neeche zameen ki purani saaf photo', 'ताजे ढग, खाली जमिनीचा जुना स्पष्ट फोटो'],
  noteCloud: ['Future clouds are a rough forecast', 'आगे के बादल मोटा अनुमान हैं', 'Aage ke baadal mota andaaza hain', 'पुढचे ढग हा ढोबळ अंदाज आहे'],
  nightMix: ['Tonight’s clouds over a map of city lights', 'आज रात के बादल, नीचे शहरों की रोशनी', 'Aaj raat ke baadal, neeche shehron ki roshni', 'आज रात्रीचे ढग, खाली शहरांचे दिवे'],
  dryUntilT: ['No rain until about {t}', '{t} तक बारिश नहीं', '{t} tak baarish nahi', '{t} पर्यंत पाऊस नाही'], tmrw: ['{t} tomorrow', 'कल {t}', 'kal {t}', 'उद्या {t}'], dry2: ['No rain expected today or tomorrow', 'आज और कल बारिश के आसार नहीं', 'Aaj aur kal baarish ke aasaar nahi', 'आज आणि उद्या पावसाची शक्यता नाही'],
  wetUntil: ['Raining until about {t}', 'करीब {t} तक बारिश होगी', 'Kareeb {t} tak baarish hogi', 'साधारण {t} पर्यंत पाऊस राहील'], wetLong: ['Rain on and off through tomorrow', 'कल तक रुक-रुक कर बारिश', 'Kal tak ruk-ruk kar baarish', 'उद्यापर्यंत अधूनमधून पाऊस'],
  cNoH: ['No rain for {n} h', '{n} घंटे बारिश नहीं', '{n} ghante baarish nahi', '{n} तास पाऊस नाही'], cNo2: ['No rain for 2 days', '2 दिन बारिश नहीं', '2 din baarish nahi', '2 दिवस पाऊस नाही'],
  twoF: ['Use two fingers to move the map', 'नक्शा हिलाने के लिए दो उँगलियाँ लगाएँ', 'Map hilane ke liye do ungliyan lagayein', 'नकाशा हलवण्यासाठी दोन बोटे वापरा'], keep: ['Save {c} to my places', '{c} को मेरी जगहों में सेव करें', '{c} ko meri jagahon mein save karein', '{c} माझ्या ठिकाणांत सेव्ह करा'],
  all: ['Show all {n}', 'सभी {n} देखें', 'Sabhi {n} dekhein', 'सर्व {n} पाहा'], less: ['Show less', 'कम दिखाएँ', 'Kam dikhayein', 'कमी दाखवा'],
  // India
  feels: ['Feels like now', 'अभी महसूस', 'Abhi mehsoos', 'आत्ता जाणवते'], humid: ['Humidity now', 'अभी नमी', 'Abhi nami', 'आत्ता आर्द्रता'], air: ['Air, estimated', 'हवा, अनुमान', 'Hawa, andaaza', 'हवा, अंदाजे'],
  aq0: ['Good', 'अच्छी', 'Achhi', 'चांगली'], aq1: ['Satisfactory', 'ठीक', 'Theek', 'समाधानकारक'], aq2: ['Moderate', 'मध्यम', 'Medium', 'मध्यम'], aq3: ['Poor', 'खराब', 'Kharab', 'खराब'], aq4: ['Very poor', 'बहुत खराब', 'Bahut kharab', 'अति खराब'], aq5: ['Severe', 'गंभीर', 'Gambhir', 'गंभीर'],
  hot: ['Very hot {a} to {b}, feels like {t}', '{a} से {b} तक तेज़ गर्मी, {t} जैसा महसूस होगा', '{a} se {b} tak tez garmi, {t} jaisa mehsoos hoga', '{a} ते {b} तीव्र उष्णता, {t} सारखे जाणवेल'], thunder: ['Thunderstorm possible around {a}', '{a} के आसपास गरज-चमक के साथ बारिश हो सकती है', '{a} ke aaspaas garaj-chamak ke saath baarish ho sakti hai', '{a} च्या सुमारास मेघगर्जनेसह पाऊस होऊ शकतो'],
  inNone: ['No active official warning covers this spot. Checked {t}.', 'इस जगह के लिए कोई सरकारी चेतावनी नहीं है। {t} पर जाँचा गया।', 'Is jagah ke liye koi sarkari chetavni nahi hai. {t} par check kiya.', 'या ठिकाणासाठी कोणताही सरकारी इशारा नाही. {t} ला तपासले.'], inSrc: ['From SACHET, India\u2019s official alert system. Checked {t}.', 'स्रोत: SACHET, भारत की सरकारी चेतावनी प्रणाली। {t} पर जाँचा गया।', 'Source: SACHET, Bharat ka sarkari alert system. {t} par check kiya.', 'स्रोत: SACHET, भारताची सरकारी इशारा प्रणाली. {t} ला तपासले.'], inDown: ['Official warnings could not be checked here. Look at', 'सरकारी चेतावनियाँ यहाँ नहीं जाँची जा सकीं। यहाँ देखें:', 'Sarkari chetavniyan yahan check nahi ho payin. Yahan dekhein:', 'सरकारी इशारे इथे तपासता आले नाहीत. इथे पाहा:'], inMore: ['More at', 'और जानकारी:', 'Aur jaankari:', 'अधिक माहिती:'], emergency: ['In an emergency call 112.', 'आपात स्थिति में 112 पर कॉल करें।', 'Emergency mein 112 par call karein.', 'आपत्कालीन स्थितीत 112 वर कॉल करा.'],
};
const tr = (k, v = {}) => { const e = WORDS[k]; return (e ? e[{ en: 0, hi: 1, hg: 2, mr: 3 }[lang]] || e[0] : k).replace(/\{(\w+)\}/g, (_, n) => v[n]); };
// Times follow the chosen place, including zones that are 30 minutes off, such as India.
let TZ = 'America/Los_Angeles';
const LOCALE = () => ({ hi: 'hi-IN-u-nu-latn', mr: 'mr-IN-u-nu-latn' })[lang] || 'en-US';
const fmt = o => { const c = {}; return t => (c[TZ + lang] ||= new Intl.DateTimeFormat(LOCALE(), { timeZone: TZ, ...o })).format(t).replace(/\b(am|pm)\b/, x => x.toUpperCase()); };
const fClock = fmt({ weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true }), fHour = fmt({ hour: 'numeric', hour12: true }), fHM = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }), fDayH = fmt({ weekday: 'short', hour: 'numeric', hour12: true });
const local = t => { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', day: 'numeric', hourCycle: 'h23' }).formatToParts(t).forEach(x => p[x.type] = +x.value); return p; };
const fHr = t => (local(t).minute ? fHM : fHour)(t), fAlert = t => (local(t).minute ? fClock : fDayH)(t), fDay = fAlert;
const nextHour = t => { const m = local(Math.ceil(t / HR) * HR).minute * MIN; let x = Math.ceil(t / HR) * HR - m; while (x < t) x += HR; return x; }, nearHour = t => nextHour(t - HR / 2);
const metric = () => unitPref ? unitPref === 'c' : !!(active && active.us === false);
const fT = f => Math.round(metric() ? (f - 32) / 1.8 : f) + '°', fW = m => metric() ? Math.round(m * 1.609) + ' km/h' : Math.round(m) + ' mph', fP = (i, long) => metric() ? (i * 25.4 < 10 ? (i * 25.4).toFixed(1) : Math.round(i * 25.4)) + ' mm' : i.toFixed(long ? 1 : 2) + (long ? ' inches' : ' in');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
async function getJSON(u, tries = 3) {
  for (let k = 1; ; k++) try { const r = await fetch(u); if (!r.ok) throw Object.assign(Error(r.status), { final: r.status === 404 || r.status === 400 }); return await r.json(); }
  catch (e) { if (k >= tries || e.final) throw e; await new Promise(r => setTimeout(r, 800 * k)); }
}

/* ---------- Base map ---------- */
const map = L.map('map', { zoomControl: false, minZoom: 4, maxZoom: 11, worldCopyJump: true, zoomSnap: .5 }).setView([34.05, -118.24], 8);
// Only credit the sources on screen, so the line stays short.
function credit() { const sat = mode !== 'radar', a = ['<a href="https://leafletjs.com">Leaflet</a>', 'Esri']; if (mode === 'radar') a.push(zone() === 'us' ? 'Radar: NOAA, Iowa Mesonet' : '<a href="https://www.rainviewer.com/">Weather data by RainViewer</a>'); if (sat) a.push(METEO[side()] ? `Contains modified EUMETSAT Meteosat data ${new Date().getFullYear()}` : 'NASA GIBS'); if (ground() === 'night' && METEO[side()]) a.push('NASA Black Marble'); a.push('<a href="https://open-meteo.com/">Open-Meteo</a>'); map.attributionControl.setPrefix(a.join(' · ')); }
L.control.zoom({ position: 'topright' }).addTo(map);
[['weather', 350], ['roads', 370], ['labels', 440]].forEach(([n, z]) => { const p = map.createPane(n); p.style.zIndex = z; p.style.pointerEvents = 'none'; });
const esri = p => `https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/{z}/{y}/{x}`;
const LIGHTS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';
let bases = [], baseOK = false, dressed = '';
// Satellite mode is only the picture: no roads, borders, names or warning shapes, whatever map style is chosen.
function setTheme(t, photo) {
  const k = t + (photo || ''); if (k === dressed) return; dressed = k; bases.forEach(b => b.remove());
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
  const [base, ref] = { dark: ['Canvas/World_Dark_Gray_Base', 'Canvas/World_Dark_Gray_Reference'], light: ['Canvas/World_Light_Gray_Base', 'Canvas/World_Light_Gray_Reference'], sat: ['World_Imagery', 'Reference/World_Boundaries_and_Places'] }[photo ? 'sat' : t];
  bases = [photo === 'night' ? L.tileLayer(LIGHTS, { maxNativeZoom: 8 }) : L.tileLayer(esri(base), {}), L.tileLayer(esri('Reference/World_Transportation'), { pane: 'roads', opacity: t === 'light' ? .45 : .3 }), L.tileLayer(esri(ref), { pane: 'labels' })];
  if (photo) bases.length = 1; map.getContainer().classList.toggle('pure', !!photo);
  bases[0].on('tileload', () => { baseOK = true; $('offline').hidden = true; });
  bases.forEach(b => b.addTo(map)); drawChart(); dirty = true;
}

/* ---------- Worker: download, decode and motion tracking, off the main thread ---------- */
const workerSource = () => {
  // Radar reflectivity (dBZ) for each color in the IEM palette, from their published lookup table.
  const US = [[0, 198, 201, 180], [5, 124, 137, 175], [10, 65, 91, 158], [11.5, 77, 125, 178], [15, 96, 180, 212], [17.5, 111, 214, 232], [18.5, 89, 214, 179], [21, 53, 214, 91], [21.5, 17, 213, 24], [24, 15, 188, 21], [29, 12, 145, 16], [34.5, 9, 94, 9], [35, 50, 115, 8], [37, 132, 157, 6], [39.5, 234, 210, 4], [40, 255, 226, 0], [49, 255, 128, 0], [49.5, 255, 0, 0], [52, 213, 0, 0], [58.5, 113, 0, 0], [59, 255, 255, 255], [63.5, 255, 146, 255], [68.5, 225, 11, 227]];
  // RainViewer's published Universal Blue scale, used outside the US.
  const WORLD = [[0, 99, 97, 89], [5, 146, 136, 113], [10, 206, 192, 135], [14, 222, 208, 151], [15, 136, 221, 238], [20, 0, 163, 224], [25, 0, 119, 170], [30, 0, 85, 136], [34, 0, 71, 104], [35, 255, 238, 0], [40, 255, 170, 0], [44, 255, 129, 0], [45, 255, 68, 0], [50, 193, 0, 0], [54, 93, 0, 0], [55, 255, 170, 255], [64, 255, 78, 255], [65, 255, 255, 255]];
  const seenUS = new Map(), seenWorld = new Map(), low = new Map(), full = new Map(), moves = new Map(), cache = new Map();
  function dbz(k, world) {
    const seen = world ? seenWorld : seenUS, PAL = world ? WORLD : US; let v = seen.get(k); if (v !== undefined) return v;
    const r = k >> 16, g = k >> 8 & 255, b = k & 255; let best = 1e9; v = 0;
    for (let i = 0; i < PAL.length - 1; i++) for (let s = 0; s < 1; s += .125) { const p = PAL[i], q = PAL[i + 1], d = (r - p[1] - (q[1] - p[1]) * s) ** 2 + (g - p[2] - (q[2] - p[2]) * s) ** 2 + (b - p[3] - (q[3] - p[3]) * s) ** 2; if (d < best) { best = d; v = p[0] + (q[0] - p[0]) * s; } }
    v = Math.round(v * 3.6); seen.set(k, v); return v;
  }
  async function tile(u) {
    if (cache.has(u)) return cache.get(u);
    const alt = u.replace('mesonet.agron.iastate.edu', 'iem.weather.im');
    for (const x of [u, alt, u, alt]) try {
      const r = await fetch(x, { signal: AbortSignal.timeout(/eumetsat/.test(x) ? 30000 : 7000) }); if (r.status === 404) return null; if (!r.ok) throw 0;
      const b = await createImageBitmap(await r.blob());
      if (cache.size > 900) { const [k, o] = cache.entries().next().value; cache.delete(k); o.close(); }
      cache.set(u, b); return b;
    } catch (e) { await new Promise(r => setTimeout(r, 300)); }
    return null;
  }
  const halve = (out, lo, W, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * W + x * 2; lo[y * w + x] = (out[i] + out[i + 1] + out[i + W] + out[i + W + 1]) >> 2; } };
  function soften(a, W, H) { const b = new Uint8Array(a.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; b[i] = (a[i - W - 1] + 2 * a[i - W] + a[i - W + 1] + 2 * a[i - 1] + 4 * a[i] + 2 * a[i + 1] + a[i + W - 1] + 2 * a[i + W] + a[i + W + 1]) >> 4; } return b; }
  /* For the first 2.5 hours, push the newest measured radar along its own recent motion. It leads alone for
     an hour, then hands over to the model. Replaying real radar showed the model only catches up after that. */
  function nowcast(model, W, H, b) {
    const L = full.get(b.last), A = low.get(b.prev), B = low.get(b.last); if (!L || !A || !B || L.length !== model.length) return model;
    const k = b.prev + '-' + b.last; if (!moves.has(k)) moves.set(k, motion(A, B, b.reach)); const { bw, bh, f } = moves.get(k), out = new Uint8Array(model.length), s = b.lead / b.gap, t = Math.min(1, Math.max(0, (b.lead - 60) / 90)), wm = t * t * (3 - 2 * t);
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
      const gx = Math.min(bw - 1, Math.max(0, x / W * bw - .5)), gy = Math.min(bh - 1, Math.max(0, y / H * bh - .5)), i = Math.min(bw - 2, gx | 0), j = Math.min(bh - 2, gy | 0), p = gx - i, q = gy - j, o = (j * bw + i) * 2, e = o + bw * 2;
      const at = c => (f[o + c] * (1 - p) + f[o + 2 + c] * p) * (1 - q) + (f[e + c] * (1 - p) + f[e + 2 + c] * p) * q, dx = at(0) * W * s, dy = at(1) * H * s;
      for (let v = y; v < y + 4; v++) for (let u = x; u < x + 4; u++) { const X = u - dx, Y = v - dy, a = Math.floor(X), c = Math.floor(Y), n = v * W + u; if (a < 0 || c < 0 || a >= W - 1 || c >= H - 1) { out[n] = model[n]; continue; } const k = (1 - wm) * Math.min(1, Math.min(X, Y, W - 1 - X, H - 1 - Y) / 60), g = X - a, h = Y - c, z = c * W + a; out[n] = ((L[z] * (1 - g) + L[z + 1] * g) * (1 - h) + (L[z + W] * (1 - g) + L[z + W + 1] * g) * h) * k + model[n] * (1 - k); }
    }
    return out;
  }
  // The same idea for cloud pictures: move the last one along for an hour, then fade into the model's cloud cover.
  function drift(model, W, H, b) {
    const L = full.get(b.last), A = low.get(b.prev), B = low.get(b.last); if (!L || !A || !B || L.length !== model.length) return model;
    const k = b.prev + '-' + b.last; if (!moves.has(k)) moves.set(k, motion(A, B, b.reach)); const { bw, bh, f } = moves.get(k), out = new Uint8Array(model.length), s = b.lead / b.gap, t = Math.min(1, Math.max(0, (b.lead - 60) / 160)), wm = t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gx = Math.min(bw - 1, Math.max(0, x / W * bw - .5)), gy = Math.min(bh - 1, Math.max(0, y / H * bh - .5)), i = Math.min(bw - 2, gx | 0), j = Math.min(bh - 2, gy | 0), p = gx - i, q = gy - j, o = (j * bw + i) * 2, e = o + bw * 2, n = (y * W + x) * 4;
      const X = x - ((f[o] * (1 - p) + f[o + 2] * p) * (1 - q) + (f[e] * (1 - p) + f[e + 2] * p) * q) * W * s, Y = y - ((f[o + 1] * (1 - p) + f[o + 3] * p) * (1 - q) + (f[e + 1] * (1 - p) + f[e + 3] * p) * q) * H * s, a = Math.floor(X), c = Math.floor(Y);
      if (a < 0 || c < 0 || a >= W - 1 || c >= H - 1) { for (let u = 0; u < 4; u++) out[n + u] = model[n + u]; continue; }
      const z = (c * W + a) * 4, g = X - a, h = Y - c, w = (1 - wm) * Math.min(1, Math.min(X, Y, W - 1 - X, H - 1 - Y) / 60);
      const px = u => (L[z + u] * (1 - g) + L[z + 4 + u] * g) * (1 - h) + (L[z + W * 4 + u] * (1 - g) + L[z + W * 4 + 4 + u] * g) * h, r = px(0), v = px(1), l = px(2), pale = Math.min(1, wm * 4) * Math.min(1, (Math.max(r, v, l) - Math.min(r, v, l)) / 50); // storm colors turn white as certainty drops
      out[n] = (r + (245 - r) * pale) * w + model[n] * (1 - w); out[n + 1] = (v + (245 - v) * pale) * w + model[n + 1] * (1 - w); out[n + 2] = (l + (245 - l) * pale) * w + model[n + 2] * (1 - w); out[n + 3] = px(3) * w + model[n + 3] * (1 - w);
    }
    return out;
  }
  const halveSky = (d, lo, W, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * 2 * W + x * 2) * 4, r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); lo[y * w + x] = mx - mn < 40 ? mx * .5 : b === mx ? 135 : 165 + r * .35; } };
  // Average intensity right around one spot, for each frame asked for, plus whether radar sees anything nearby.
  function probe(m) {
    const at = (L, R) => { const x = Math.round(m.x * L.w), y = Math.round(m.y * L.h); let s = 0, n = 0, mx = 0; for (let j = y - R; j <= y + R; j++) for (let i = x - R; i <= x + R; i++) if (i >= 0 && j >= 0 && i < L.w && j < L.h) { const v = L.a[j * L.w + i]; s += v; n++; if (v > mx) mx = v; } return [n ? s / n : 0, mx]; };
    const L = low.get(m.last); postMessage({ probe: m.probe, seen: !!L && at(L, 30)[1] >= 54, v: m.ids.map(i => low.has(i) ? at(low.get(i), 1)[0] / 3.6 : null) });
  }
  async function frame(m) {
    const W = m.cols * 256, H = m.rows * 256, c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    const im = await Promise.all(m.urls.map(tile)), u = m.up; let ok = 0; c.imageSmoothingEnabled = false;
    im.forEach((b, i) => { if (!b) return; ok++; if (im.length === 1) c.drawImage(b, 0, 0, W, H); else if (u) c.drawImage(b, (i % u.cols * 2 - u.dx) * 256, ((i / u.cols | 0) * 2 - u.dy) * 256, 512, 512); else c.drawImage(b, i % m.cols * 256, (i / m.cols | 0) * 256); });
    if (ok < im.length / 2) return postMessage({ id: m.id, dead: true });
    const d = c.getImageData(0, 0, W, H).data, n = W * H, w = W / 2, h = H / 2, lo = new Uint8Array(w * h); let out;
    if (m.sat) {
      out = new Uint8Array(d.buffer);
      halveSky(out, lo, W, w, h); if (m.keep) full.set(m.id, out.slice());
    } else {
      out = new Uint8Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) if (d[j + 3]) out[i] = dbz(d[j] << 16 | d[j + 1] << 8 | d[j + 2], m.world);
      if (u) out = soften(out, W, H);
      if (m.blend) out = nowcast(out, W, H, m.blend);
      halve(out, lo, W, w, h); if (m.keep) full.set(m.id, out.slice());
    }
    low.set(m.id, { a: lo, w, h });
    postMessage({ id: m.id, W, H, sat: m.sat, buf: out.buffer }, [out.buffer]);
  }
  // Outside the US the future comes as forecast values on a grid. Spread them smoothly over the same pixels.
  function field(m) {
    const W = m.cols * 256, H = m.rows * 256, w = W / 2, h = H / 2, { nx, ny, box, v } = m, lo = new Uint8Array(w * h), sky = m.sky, out = new Uint8Array(W * H * (sky ? 4 : 1)), g = (i, j) => v[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    const B = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    for (let y = 0; y < h; y++) {
      const gy = (y * 2 + 1 - box[1]) / (box[3] - box[1]) * (ny - 1), j = Math.floor(gy), by = B(gy - j);
      for (let x = 0; x < w; x++) {
        const gx = (x * 2 + 1 - box[0]) / (box[2] - box[0]) * (nx - 1), i = Math.floor(gx), edge = Math.min(1, Math.max(0, 1 + Math.min(gx, nx - 1 - gx, gy, ny - 1 - gy) * 1.5)); if (!edge) continue;
        const bx = B(gx - i); let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += by[b] * bx[a] * g(i + a - 1, j + b - 1);
        if (sky) { const c = 255 * (sky[0] * .9 + (sky[1] - sky[0] * .9) * .76 * Math.max(0, s) ** 1.35), al = 255 * edge; for (const o of [y * 2 * W + x * 2, y * 2 * W + x * 2 + 1, (y * 2 + 1) * W + x * 2, (y * 2 + 1) * W + x * 2 + 1]) { out[o * 4] = out[o * 4 + 1] = out[o * 4 + 2] = c; out[o * 4 + 3] = al; } continue; }
        const q = Math.min(255, Math.max(0, s * 3.6 * edge)); lo[y * w + x] = q; const o = y * 2 * W + x * 2; out[o] = out[o + 1] = out[o + W] = out[o + W + 1] = q;
      }
    }
    if (sky) { const res = m.blend ? drift(out, W, H, m.blend) : out; halveSky(res, lo, W, w, h); low.set(m.id, { a: lo, w, h }); postMessage({ id: m.id, W, H, sat: true, buf: res.buffer }, [res.buffer]); return; }
    let res = out; if (m.blend) { res = nowcast(soften(out, W, H), W, H, m.blend); halve(res, lo, W, w, h); }
    low.set(m.id, { a: lo, w, h }); postMessage({ id: m.id, W, H, sat: false, buf: res.buffer }, [res.buffer]);
  }
  // Block matching: first one shift for the whole view, then a local refinement per 16 px block, then smoothing.
  function flow(m) { const A = low.get(m.a), B = low.get(m.b); if (!A || !B || A.w !== B.w || A.h !== B.h) return; const { bw, bh, f } = motion(A, B, m.reach); postMessage({ flow: m.key, bw, bh, buf: f.buffer }, [f.buffer]); }
  function motion(A, B, reach) {
    const { w, h } = A, a = A.a, b = B.a, R = Math.min(30, Math.ceil(reach)), bw = w / 16, bh = h / 16;
    let gx = 0, gy = 0, gb = 1e9;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let s = 0, n = 0; for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y += 3) for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x += 3) { s += Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]); n++; }
      s = s / n * (1 + .004 * Math.hypot(dx, dy)); if (s < gb) { gb = s; gx = dx; gy = dy; }
    }
    const raw = new Float32Array(bw * bh * 3), S = 5, side = 2 * S + 1, cost = new Float32Array(side * side);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const cx = i * 16 + 8, cy = j * 16 + 8; let best = 1e9, bi = 0, sum = 0, mass = 0;
      for (let y = cy - 16; y < cy + 16; y += 2) for (let x = cx - 16; x < cx + 16; x += 2) if (x >= 0 && y >= 0 && x < w && y < h) mass += a[y * w + x];
      for (let q = 0; q < side * side; q++) {
        const dx = gx + q % side - S, dy = gy + (q / side | 0) - S; let s = 0, n = 1;
        for (let y = cy - 16; y < cy + 16; y += 2) for (let x = cx - 16; x < cx + 16; x += 2) { const X = x + dx, Y = y + dy; if (x < 0 || y < 0 || x >= w || y >= h || X < 0 || Y < 0 || X >= w || Y >= h) continue; s += Math.abs(a[y * w + x] - b[Y * w + X]); n++; }
        s = s / n + .12 * Math.hypot(dx - gx, dy - gy); cost[q] = s; sum += s; if (s < best) { best = s; bi = q; }
      }
      const qx = bi % side, qy = bi / side | 0, sub = (l, c, r) => { const d = l - 2 * c + r; return d > 1e-3 ? Math.max(-.5, Math.min(.5, .5 * (l - r) / d)) : 0; };
      const o = (j * bw + i) * 3;
      raw[o] = gx + qx - S + (qx && qx < side - 1 ? sub(cost[bi - 1], cost[bi], cost[bi + 1]) : 0);
      raw[o + 1] = gy + qy - S + (qy && qy < side - 1 ? sub(cost[bi - side], cost[bi], cost[bi + side]) : 0);
      raw[o + 2] = mass < 400 ? 0 : Math.max(0, sum / (side * side) - best) / (best + 2);
    }
    const out = new Float32Array(bw * bh * 2);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      let u = gx * .03, v = gy * .03, t = .03;
      for (let y = Math.max(0, j - 4); y <= Math.min(bh - 1, j + 4); y++) for (let x = Math.max(0, i - 4); x <= Math.min(bw - 1, i + 4); x++) { const o = (y * bw + x) * 3, k = raw[o + 2] * Math.exp(-((x - i) ** 2 + (y - j) ** 2) / 5); u += raw[o] * k; v += raw[o + 1] * k; t += k; }
      out[(j * bw + i) * 2] = u / t / w; out[(j * bw + i) * 2 + 1] = v / t / h;
    }
    return { bw, bh, f: out };
  }
  onmessage = async e => {
    const m = e.data;
    if (m.drop) m.drop.forEach(i => { low.delete(i); full.delete(i); moves.forEach((_, k) => { if (k.split('-').includes('' + i)) moves.delete(k); }); });
    else if (m.probe) probe(m);
    else if (m.warm) { for (const u of m.warm) await tile(u); }
    else if (m.a) flow(m); else if (m.v) field(m); else frame(m);
  };
};
const worker = new Worker(URL.createObjectURL(new Blob([`(${workerSource})()`], { type: 'text/javascript' })));

/* ---------- WebGL: slide rain along its measured path between two frames ---------- */
const glc = el('canvas'); glc.id = 'gl'; map.getPane('weather').append(glc);
const gl = glc.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
let prog, U = {}, lut;
if (gl) {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
  uniform vec4 box; out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); uv=mix(box.xy,box.zw,p); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es
  precision highp float; precision highp sampler2D;
  in vec2 uv; out vec4 o; uniform sampler2D A,B,F,P; uniform float k,op; uniform vec2 size; uniform bool sat, veil; uniform vec3 ink; uniform vec2 span; uniform float close, dark;
  vec4 smoothTex(sampler2D t, vec2 c){ vec2 p=c*size-.5, f=fract(p); p-=f; vec2 q=1.-f, w0=q*q*q/6., w3=f*f*f/6., w1=2./3.-.5*f*f*(2.-f), w2=2./3.-.5*q*q*(2.-q);
    vec2 g0=w0+w1, g1=w2+w3, a=(p-.5+w1/g0)/size, b=(p+1.5+w3/g1)/size;
    return g0.y*(g0.x*texture(t,a)+g1.x*texture(t,vec2(b.x,a.y)))+g1.y*(g0.x*texture(t,vec2(a.x,b.y))+g1.x*texture(t,b)); }
  void main(){ if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) discard;
    vec2 f=texture(F,uv).rg; vec4 v=mix(smoothTex(A,uv-f*k),smoothTex(B,uv+f*(1.-k)),k);
    if(veil){ // Warm ground turns clear, clouds turn solid, and very cold storm tops keep their colors.
      float hi=max(v.r,max(v.g,v.b)), c=smoothstep(.1,.28,hi-min(v.r,min(v.g,v.b))), a=mix(smoothstep(span.x,span.y,hi),.95,c)*v.a*op; o=vec4(mix(ink*(.72+.28*hi),v.rgb,c*(1.-close))*a,a); }
    else if(sat){ // Zoomed out, show the picture itself. Zoomed in, keep only its clouds, over the sharp ground below.
      vec3 lit=min(pow(v.rgb,vec3(.82))*1.08,1.); float c=smoothstep(mix(.42,.24,dark),mix(.72,.52,dark),min(v.g,v.b));
      vec4 clouds=vec4(mix(lit,vec3(1),.35)*c,c+(1.-c)*dark*.62); o=mix(vec4(lit,1),clouds,close)*v.a*op; } else { vec4 c=texture(P,vec2(v.r,.5)); o=vec4(c.rgb*c.a,c.a)*op; } }`));
  gl.linkProgram(prog); gl.useProgram(prog);
  ['box', 'A', 'B', 'F', 'P', 'k', 'op', 'size', 'sat', 'veil', 'ink', 'span', 'close', 'dark'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  ['A', 'B', 'F', 'P'].forEach((n, i) => gl.uniform1i(U[n], i));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
}
const RAIN = [[6, 90, 150, 190, 0], [12, 92, 168, 205, .35], [18, 70, 196, 190, .72], [23, 52, 190, 110, .85], [30, 24, 150, 62, .9], [36, 96, 176, 40, .92], [40, 250, 220, 50, .94], [46, 255, 156, 32, .95], [51, 240, 62, 40, .96], [58, 190, 20, 60, .97], [66, 232, 90, 220, .98]];
function texture(w, h, fi, f, t, data) {
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, f, t, data);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, ...p)); return x;
}
let zero;
if (gl) {
  const d = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) { const z = i / 3.6; let j = 0; while (j < RAIN.length - 2 && z > RAIN[j + 1][0]) j++; const p = RAIN[j], q = RAIN[j + 1], s = cl((z - p[0]) / (q[0] - p[0]), 0, 1); for (let c = 0; c < 4; c++) d[i * 4 + c] = (p[c + 1] + (q[c + 1] - p[c + 1]) * s) * (c === 3 ? 255 : 1); }
  lut = texture(256, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d);
  zero = texture(1, 1, gl.RG16F, gl.RG, gl.FLOAT, new Float32Array(2));
}

/* ---------- Frames ---------- */
const IEM = 'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/', RUN = 'data/gis/images/4326/hrrr/refd_0060.json';
const whole = (u, t, px = 256) => { const S = 20037508.342789244, s = 2 * S / 2 ** t.z; return u.replace('{w}', t.cols * px).replace('{h}', t.rows * px).replace('{box}', [-S + t.x * s, S - (t.y + t.rows) * s, -S + (t.x + t.cols) * s, S - t.y * s]); };
const gibs = (l, z, t) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${new Date(t).toISOString().slice(0, 19)}Z/GoogleMapsCompatible_Level${z}/{z}/{y}/{x}.png`;
const stamp = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 12);
let mode = 'radar', ahead = 6, tracks = [], cur = Date.now(), t0 = cur - 2 * HR, t1 = cur + 6 * HR, playing = !calm, speed = 1, build = 0, uid = 1, dirty = true, fade = 1, hold = 0;
const byId = new Map(), flows = new Map();

function radarTimes(now, init, hours) {
  const a = [], last = Math.floor((now - 6 * MIN) / (5 * MIN)) * 5 * MIN;
  for (let t = last - 110 * MIN; t <= last; t += 10 * MIN) a.push({ t, url: IEM + `ridge::USCOMP-N0Q-${stamp(t)}/{z}/{x}/{y}.png` });
  if (init) for (let m = Math.ceil((now - init) / MIN / 15) * 15; m <= 1080 && init + m * MIN <= now + hours * HR + 1; m += 15) a.push({ t: init + m * MIN, url: IEM + `hrrr::REFD-F${String(m).padStart(4, '0')}-0/{z}/{x}/{y}.png?run=${init / MIN}`, future: true });
  return a;
}
const probe = u => new Promise(r => { const i = new Image; i.onload = () => r(true); i.onerror = () => r(false); i.src = u; });
// Which feeds cover the middle of the map.
const middle = () => { const c = map.getCenter().wrap(); return { la: c.lat, lo: c.lng }; };
const zone = () => { const { la, lo } = middle(); return la > 22 && la < 51 && lo > -127 && lo < -64 ? 'us' : 'world'; };
const side = () => { const { lo } = middle(); return lo >= 92 || lo < -175 ? 'Himawari' : lo >= 38 ? 'Indian' : lo >= -37 ? 'Europe' : lo > -103 ? 'East' : 'West'; };
// Meteosat comes as one picture per frame. Images at least an hour old are free to use, so stop there.
const METEO = { Europe: { ir: 'mtg_fd:ir105_hrfi', geo: 'mtg_fd:rgb_geocolour', slot: 10, step: 20 }, Indian: { ir: 'msg_iodc:ir108', geo: 'msg_iodc:rgb_naturalenhncd', day: true, slot: 15, step: 30 } };
const WMS = 'https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&styles=&format=image/jpeg&crs=EPSG:3857';
const wms = (layer, t) => `${WMS}&layers=${layer}&time=${new Date(t).toISOString().slice(0, 19)}Z&width={w}&height={h}&bbox={box}`;
// Height of the sun in degrees, good to about a degree.
function sun(t, la, lo) { const d = t / 864e5 - 10957.5, g = (357.53 + .98560028 * d) * Math.PI / 180, l = (280.46 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * Math.PI / 180, e = 23.44 * Math.PI / 180, dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), h = (280.46 + 360.98564737 * d + lo) * Math.PI / 180 - ra, f = la * Math.PI / 180; return Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)) * 180 / Math.PI; }
// What satellite mode sits on. Meteosat over India has color only in daylight and the free Himawari feed has none,
// so after dark both show infrared clouds over city lights. Himawari uses the ground photo by day.
const dayOnly = () => ['Indian', 'Himawari'].includes(side()), ground = () => mode !== 'geo' ? '' : dayOnly() && sun(Date.now() - 62 * MIN, middle().la, middle().lo) <= 12 ? 'night' : 'day';
async function satTimes(now, photo) {
  const sd = side(), M = METEO[sd];
  if (M) {
    const layer = photo ? M.geo : M.ir, slot = M.slot * MIN; if (!layer) return null; const c = map.project(map.getCenter().wrap(), 4).divideBy(256).floor(), one = { z: 4, x: c.x, y: c.y, cols: 1, rows: 1 };
    let t = Math.floor((now - 62 * MIN) / slot) * slot, k = 0; const { la, lo } = middle(), lit = x => !photo || !M.day || sun(x, la, lo) > 12; for (let n = 0; n < 96 && !lit(t); n++) t -= slot; for (; k < 5; k++, t -= slot) if (await probe(whole(wms(layer, t), one, 64))) break;
    return k === 5 ? [] : Array.from({ length: 10 }, (_, i) => ({ t: t - (9 - i) * M.step * MIN, url: wms(layer, t - (9 - i) * M.step * MIN), one: true })).filter(f => lit(f.t));
  }
  const z = photo ? 7 : 6; if (photo && sd === 'Himawari') return null;
  const name = sd === 'Himawari' ? 'Himawari_AHI_Band13_Clean_Infrared' : `GOES-${sd}_ABI_${photo ? 'GeoColor' : 'Band13_Clean_Infrared'}`, c = map.project(map.getCenter().wrap(), 6).divideBy(256).floor();
  let t = Math.floor((now - 20 * MIN) / (10 * MIN)) * 10 * MIN, k = 0;
  for (; k < 14; k++, t -= 10 * MIN) if (await probe(gibs(name, z, t).replace('{z}', 6).replace('{y}', c.y).replace('{x}', c.x))) break;
  return k === 14 ? [] : Array.from({ length: 24 }, (_, i) => ({ t: t - (23 - i) * 10 * MIN, url: gibs(name, z, t - (23 - i) * 10 * MIN) }));
}
async function worldTimes(now, hours) {
  let a = []; try { const j = await getJSON('https://api.rainviewer.com/public/weather-maps.json'); a = j.radar.past.map(f => ({ t: f.time * 1000, url: `${j.host}${f.path}/256/{z}/{x}/{y}/2/1_0.png`, world: true })); } catch (e) { }
  const from = a.length ? a[a.length - 1].t : now; for (let h = Math.ceil(from / HR) * HR; h <= now + (hours + 1) * HR && hours; h += HR) if (h - HR / 2 > from + (a.length ? 148 : 5) * MIN) a.push({ t: h - HR / 2, future: true, grid: true });
  if (a[0] && a[0].url && hours) for (let m = 15; m < 150; m += 15) a.push({ t: from + m * MIN, future: true, grid: true });
  return a.sort((x, y) => x.t - y.t);
}
let runAsk = null;
function modelRun() {
  if (!runAsk || Date.now() - runAsk.at > 5 * MIN) runAsk = { at: Date.now(), p: Promise.any(['https://mesonet.agron.iastate.edu/', 'https://iem.weather.im/'].map(h => getJSON(h + RUN, 2))).then(j => Date.parse(j.model_init_utc)).catch(() => { runAsk = null; return null; }) };
  return runAsk.p;
}
// Past cloud pictures, then forecast steps: every half hour while the clouds are moved along, hourly after that.
function skyTimes(list, now, hours) {
  const L = list.length && list[list.length - 1].t, end = now + hours * HR, a = [...list]; if (!L || !hours) return a;
  for (let t = L + 30 * MIN; t <= Math.min(end, L + 210 * MIN); t += 30 * MIN) a.push({ t, future: true, grid: true });
  for (let t = Math.ceil((L + 240 * MIN) / HR) * HR; t <= end + 30 * MIN; t += HR) a.push({ t, future: true, grid: true }); return a;
}
async function findSets(m, hours) {
  const now = Date.now(), world = zone() === 'world';
  if (m === 'radar') {
    if (world) return { note: 'noteWorld', sets: [{ sat: false, op: .9, list: await worldTimes(now, hours) }] };
    const init = await modelRun(); return { note: init ? '' : 'noteNoFuture', sets: [{ sat: false, op: .9, list: radarTimes(now, init, hours) }] };
  }
  const under = m === 'geo' ? dayOnly() && (ground() === 'night' || side() === 'Himawari') : false, list = await satTimes(now, m === 'geo' && !under); if (!list) return { none: true, sets: [] };
  const note = !list[0] || !list[0].one ? '' : 'noteHour', fine = METEO[side()] === METEO.Europe ? 7 : 6;
  if (under) return { note, sets: [{ sat: true, veil: true, white: true, op: .95, max: fine, list }] };
  if (m === 'geo') return { note, sets: [{ sat: true, op: 1, max: 7, list }] };
  const s = [{ sat: true, veil: true, op: .95, max: fine, sky: true, list: skyTimes(list.slice(-19), now, hours) }];
  return { note: hours ? 'noteCloud' : note, sets: s };
}

/* A view is one layer with all its frames. Finished views stay in memory so switching back is instant. */
const views = new Map();
let V = null, staged = null, warmed = false, noCover = false, asked = '';
const viewKey = () => mode === 'radar' ? 'radar' + ahead + zone() : mode + (mode === 'ir' ? ahead : '') + side() + zone() + (ground() || '');
function bounds(s, hi) { const z = cl(Math.ceil(map.getZoom()) - (hi ? 1 : 2), 4, Math.min(7, s.max || 7)); return { z, a: map.project(map.containerPointToLatLng([0, 0]), z), b: map.project(map.containerPointToLatLng(map.getSize()), z) }; }
const covers = v => v.tracks.every(t => { const n = bounds(t.set, v.hi); return t.z === n.z && n.a.x >= t.x * 256 && n.a.y >= t.y * 256 && n.b.x <= (t.x + t.cols) * 256 && n.b.y <= (t.y + t.rows) * 256 && (!t.box || n.a.x >= t.x * 256 + t.box[0] && n.a.y >= t.y * 256 + t.box[1] && n.b.x <= t.x * 256 + t.box[2] && n.b.y <= t.y * 256 + t.box[3]); });
function makeView(key, found, made, hi) {
  const sets = found.sets.filter(x => x.list.length); if (!sets.length) return null;
  const v = { key, found, made, hi, note: found.note, t0: Math.max(...sets.map(x => x.list[0].t)), t1: Math.min(...sets.map(x => x.list[x.list.length - 1].t)) };
  v.tracks = sets.map(set => {
    const { z, a, b } = bounds(set, hi), px = (b.x - a.x) * .12, py = (b.y - a.y) * .12, x = Math.floor((a.x - px) / 256), y = Math.floor((a.y - py) / 256), cols = Math.floor((b.x + px) / 256) - x + 1, rows = Math.floor((b.y + py) / 256) - y + 1;
    const t = { z, x, y, cols, rows, sat: set.sat, op: set.op, set, view: v }; if (set.list.some(f => f.grid)) { const gx = (b.x - a.x) * .1, gy = (b.y - a.y) * .1; t.box = [Math.max(0, a.x - gx - x * 256), Math.max(0, a.y - gy - y * 256), Math.min(cols * 256, b.x + gx - x * 256), Math.min(rows * 256, b.y + gy - y * 256)]; }
    t.frames = set.list.map(f => ({ ...f, id: uid++, track: t })); t.frames.forEach(f => byId.set(f.id, f)); if (!set.sat || set.sky) plan(t); return t;
  });
  return v;
}
// Mark the newest radar frame, one from about 30 minutes earlier, and the forecast frames they will steer.
function plan(t) {
  const past = t.frames.filter(f => !f.future), L = past[past.length - 1]; if (past.length < 3) return; const P = past.reduce((a, f) => Math.abs(L.t - 30 * MIN - f.t) < Math.abs(L.t - 30 * MIN - a.t) ? f : a), gap = (L.t - P.t) / MIN, km = 156.5 * .83 / 2 ** t.z * 2; t.last = L; L.keep = true;
  t.frames.filter(f => f.future && f.t < L.t + (t.sat ? 220 : 150) * MIN).forEach(f => { f.needs = [L, P]; f.blend = { last: L.id, prev: P.id, gap, lead: (f.t - L.t) / MIN, reach: gap / 60 * 120 / km + 1 }; });
}
function dropStaged() { if (staged) { freeView(staged); staged = null; } }
// Respect slow or metered connections: skip the extra detail and background loading.
const slow = () => { const c = navigator.connection; return !!c && (c.saveData || /2g|3g/.test(c.effectiveType || '')); };
// Once the quick version is playing, load the same view at twice the detail and swap it in.
function sharpen() {
  if (V && slow()) { V.sharp = true; return; }
  if (!V || V.hi || V.sharp || staged || document.visibilityState !== 'visible') return; V.sharp = true; const n = bounds(V.tracks[0].set, true); if (n.z === V.tracks[0].z || (n.b.x - n.a.x) * (n.b.y - n.a.y) > (V.tracks[0].sat ? 9.6e6 / V.tracks[0].frames.length : 1.7e6)) return;
  const v = makeView(V.key, V.found, V.made, true); if (v) { staged = v; enqueue(v); }
}
function freeView(v) {
  if (!v) return; const ids = [];
  v.tracks.forEach(t => t.frames.forEach((f, i) => { ids.push(f.id); byId.delete(f.id); if (f.tex) gl.deleteTexture(f.tex); if (f.sent && !f.tex && !f.dead) inflight--; }));
  const gone = new Set(ids); flows.forEach((f, k) => { if (gone.has(+k.split('-')[0])) { if (f.tex) gl.deleteTexture(f.tex); flows.delete(k); } }); worker.postMessage({ drop: ids });
}
function activate(v, keep) {
  const old = views.get(v.key); if (old && old !== v) freeView(old); views.delete(v.key); views.set(v.key, v); V = v;
  while (views.size > 4) { const [k, x] = views.entries().next().value; views.delete(k); freeView(x); } // keep only the last few layers in memory
  tracks = v.tracks; t0 = v.t0; t1 = v.t1;
  if (!keep || cur < t0 || cur > t1) cur = v.t1 > Date.now() + HR ? cl(Date.now() - 30 * MIN, t0, t1) : t0;
  hold = 0; fade = 1; lastClock = ''; $('range').hidden = mode === 'geo'; ticks(); legend(); enqueue(v); progress(); dirty = true;
}
async function refresh(silent, keep = silent) {
  if (!gl) return; const id = ++build, key = viewKey(), have = views.get(key); dropStaged(); asked = key; setTheme($('themeS').value, ground()); credit(); legend(); if (!silent) noCover = failed = false;
  if (!silent) { if (have && Date.now() - have.made < 12 * MIN && covers(have)) return activate(have, keep); tracks = []; V = null; dirty = true; progress(); legend(); }
  const found = await findSets(mode, ahead); if (id !== build) return;
  const v = makeView(key, found, Date.now());
  if (!v) { if (!silent) { failed = true; noCover = !!found.none; progress(); } return; }
  if (silent && V) { staged = v; enqueue(v); } else activate(v, keep);
}
function region() { if (!gl) return; if (!V) { if (asked && asked !== viewKey()) refresh(false); return; } if (V.key !== viewKey()) { refresh(false, true); return; } if (covers(V)) return; dropStaged(); const v = makeView(V.key, V.found, V.made); if (v) activate(v, true); }

/* ---------- Loading ---------- */
let queue = [], inflight = 0, failed = false;
const framesOf = v => v.tracks.flatMap(t => t.frames), done = f => f.tex || f.dead;
function enqueue(v) { const order = f => f.track.last && (f === f.track.last || Math.abs(f.track.last.t - f.t - 30 * MIN) < 6 * MIN) ? -1e9 : f.t >= cur - 16 * MIN ? f.t - cur : f.t - cur + 1e9; queue = framesOf(v).filter(f => !f.sent).sort((a, b) => order(a) - order(b)); pump(); }
// Model radar is no finer than zoom 6, so sharper views reuse those tiles at double size.
const half = (f, t) => f.future && f.url && t.view && t.view.hi && t.z > 6;
function coarse(t) { const x = Math.floor(t.x / 2), y = Math.floor(t.y / 2); return { z: t.z - 1, x, y, cols: Math.floor((t.x + t.cols - 1) / 2) - x + 1, rows: Math.floor((t.y + t.rows - 1) / 2) - y + 1 }; }
const urlsFor = (f, t) => { if (f.one) return [whole(f.url, t)]; const u = []; for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) u.push(f.url.replace('{z}', t.z).replace('{x}', t.x + c).replace('{y}', t.y + r)); return u; };
// Rain forecast on a grid of points across the view, turned into the same intensity scale that radar uses.
const NX = 13, NY = 9;
const spanOf = t => t.set.list[0].one ? [.2, .78] : [.58, 1];
function gridFor(t) {
  return t.ask ||= (async () => {
    const pts = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) pts.push(map.unproject([t.x * 256 + t.box[0] + (t.box[2] - t.box[0]) * i / (NX - 1), t.y * 256 + t.box[1] + (t.box[3] - t.box[1]) * j / (NY - 1)], t.z).wrap());
    if (t.set.sky) { // High clouds look brightest from space, low ones faintest.
      const d = await getJSON(`https://api.open-meteo.com/v1/forecast?timeformat=unixtime&latitude=${pts.map(p => p.lat.toFixed(2))}&longitude=${pts.map(p => p.lng.toFixed(2))}&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high&past_hours=2&forecast_hours=19`), at = d[0].hourly.time, c = d.map(({ hourly: h }) => at.map((_, k) => 1 - (1 - (h.cloud_cover_high[k] || 0) / 100) * (1 - .7 * (h.cloud_cover_mid[k] || 0) / 100) * (1 - .35 * (h.cloud_cover_low[k] || 0) / 100)));
      return t => { const x = (t / 1000 - at[0]) / 3600, k = cl(Math.floor(x), 0, at.length - 2), q = cl(x - k, 0, 1); return x < -1 || x > at.length ? null : Float32Array.from(c, p => p[k] * (1 - q) + p[k + 1] * q); };
    }
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?timeformat=unixtime&latitude=${pts.map(p => p.lat.toFixed(2))}&longitude=${pts.map(p => p.lng.toFixed(2))}&hourly=precipitation&past_hours=2&forecast_hours=19&models=${BLEND}`), at = d[0].hourly.time; d.forEach((x, i) => { const b = blend(x.hourly, fitFor(pts[i].lat, pts[i].lng) === 'india' ? 'india' : 'world'); x.mm = b.map(c => c ? c.soft : 0); });
    // Hourly totals belong to the middle of their hour, so read between the two nearest middles.
    return t => { const x = (t / 1000 - at[0]) / 3600 + .5, k = cl(Math.floor(x), 0, at.length - 2), q = cl(x - k, 0, 1); return x < -1 || x > at.length ? null : Float32Array.from(d, p => { const mm = (p.mm[k] || 0) * (1 - q) + (p.mm[k + 1] || 0) * q; return mm < .05 ? 0 : Math.max(0, 10 * Math.log10(200 * mm ** 1.6)); }); };
  })();
}
async function sendGrid(f, t) { let v = null; try { v = (await gridFor(t))(f.t); } catch (e) { } if (!byId.has(f.id)) return; if (v) worker.postMessage({ id: f.id, cols: t.cols, rows: t.rows, box: t.box, nx: NX, ny: NY, v, blend: f.blend, sky: t.set.sky && spanOf(t) }); else worker.onmessage({ data: { id: f.id, dead: true } }); }
function pump() { while (inflight < 8 && queue.length) { const q = queue.findIndex(f => !f.needs || f.needs.every(done)); if (q < 0) return; const f = queue.splice(q, 1)[0], t = f.track, c = half(f, t) ? coarse(t) : null; f.sent = true; inflight++; if (f.grid) sendGrid(f, t); else worker.postMessage({ id: f.id, urls: urlsFor(f, c || t), cols: t.cols, rows: t.rows, sat: t.sat, world: f.world, keep: f.keep, blend: f.blend, up: c && { cols: c.cols, dx: t.x - c.x * 2, dy: t.y - c.y * 2 } }); } }
worker.onmessage = e => {
  const m = e.data; if (m.probe) { measured(m); return; }
  if (m.flow) { const f = flows.get(m.flow); if (f) f.tex = texture(m.bw, m.bh, gl.RG16F, gl.RG, gl.FLOAT, new Float32Array(m.buf)); dirty = true; progress(); return; }
  const f = byId.get(m.id); if (!f) return;
  if (m.dead) f.dead = true; else { f.tex = m.sat ? texture(m.W, m.H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.buf)) : texture(m.W, m.H, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(m.buf)); f.w = m.W; f.h = m.H; }
  inflight--; pump(); link(f.track);
  if (staged && f.track.view === staged && framesOf(staged).every(done)) { const v = staged; staged = null; if (framesOf(v).some(x => x.tex)) activate(v, true); }
  if (f.track.view === V) { rail(); progress(); dirty = true; }
};
// The card covers the wait until playback can run. After that the timeline shows the rest filling in.
let ready = false;
function progress() {
  const all = V ? framesOf(V) : [], n = all.filter(done).length, total = all.length, dead = total && all.every(f => f.dead), finished = total && n === total;
  if (dead) failed = true; else if (V) failed = false;
  ready = !!V && !dead && (finished || n >= Math.min(12, total)) && !waiting();
  const card = $('loading'), what = tr('n_' + mode), pct = V ? Math.round(n / total * 100) : 0; card.hidden = ready && !failed; card.classList.toggle('bad', failed);
  $('loadT').textContent = failed ? noCover ? tr('noCover', { what }) : tr('feedDown', { what }) : tr('loading', { what }); $('loadN').textContent = failed ? tr(noCover ? 'noCover2' : 'feedDown2') : V ? tr('frames', { n, total }) : tr('finding'); $('loadB').style.width = Math.max(4, pct) + '%'; $('loadR').hidden = !failed || noCover;
  $('track').classList.toggle('busy', !finished && !failed); document.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('busy', b.dataset.m === mode && !ready && !failed)); $('play').classList.toggle('busy', !ready && !failed);
  $('status').textContent = ready && !finished ? tr('rest', { pct }) : ready && V.note ? tr(V.note) : '';
  if (finished && !failed) { checkSpot(); if (ready) { if (V.hi || V.sharp) { if (!warmed && mode === 'radar') { warmed = true; warm(); } } else setTimeout(() => { sharpen(); if (!staged) progress(); }, 300); } }
}
// Once rain is in, quietly fetch the cloud images so that layer opens fast too.
async function warm() { if (slow()) return; const f = await findSets('ir', 0), v = f.sets[0]; if (!v || !v.list.length || v.list[0].one) return; const { z, a, b } = bounds(v), px = (b.x - a.x) * .12, py = (b.y - a.y) * .12, x = Math.floor((a.x - px) / 256), y = Math.floor((a.y - py) / 256), t = { z, x, y, cols: Math.floor((b.x + px) / 256) - x + 1, rows: Math.floor((b.y + py) / 256) - y + 1 }; worker.postMessage({ warm: v.list.flatMap(i => urlsFor(i, t)) }); }
// Ask for motion between neighbors once both have arrived.
function link(t) {
  const g = t.frames.filter(f => !f.dead);
  for (let i = 0; i + 1 < g.length; i++) { const a = g[i], b = g[i + 1], key = a.id + '-' + b.id; if (a.tex && b.tex && !flows.has(key)) { flows.set(key, {}); const km = 156.5 * .83 / 2 ** t.z * 2, mins = (b.t - a.t) / MIN; worker.postMessage({ key, a: a.id, b: b.id, reach: mins / 60 * (t.sat ? 190 : 120) / km + 1 }); } }
}
function pair(t) { const g = t.frames.filter(f => !f.dead); let i = 0; while (i + 1 < g.length && g[i + 1].t <= cur) i++; return [g[i], g[i + 1]]; }
const waiting = () => tracks.some(t => { const [a, b] = pair(t); return (a && !a.tex) || (b && (!b.tex || !(flows.get(a.id + '-' + b.id) || {}).tex)); });

function draw() {
  if (!gl) return; const r = Math.min(devicePixelRatio || 1, 1.5), s = map.getSize(), W = Math.round(s.x * r), H = Math.round(s.y * r);
  if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; glc.style.width = s.x + 'px'; glc.style.height = s.y + 'px'; }
  L.DomUtil.setPosition(glc, map.containerPointToLayerPoint([0, 0]));
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  tracks.forEach(t => {
    let [a, b] = pair(t); if (!a || !a.tex) return; if (!b || !b.tex) b = a;
    const k = b === a ? 0 : cl((cur - a.t) / (b.t - a.t), 0, 1), fl = (flows.get(a.id + '-' + b.id) || {}).tex || zero;
    const p = map.project(map.containerPointToLatLng([0, 0]), t.z), q = map.project(map.containerPointToLatLng(s), t.z), w = t.cols * 256, h = t.rows * 256;
    [a.tex, b.tex, fl, lut].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    gl.uniform4f(U.box, (p.x - t.x * 256) / w, (p.y - t.y * 256) / h, (q.x - t.x * 256) / w, (q.y - t.y * 256) / h);
    gl.uniform1f(U.k, k); gl.uniform1f(U.op, t.op * fade); gl.uniform2f(U.size, a.w, a.h); gl.uniform1i(U.sat, t.sat); gl.uniform1i(U.veil, !!t.set.veil); { const e = mode === 'geo' ? sun(cur, middle().la, middle().lo) : 90; gl.uniform1f(U.close, t.set.veil ? +!!t.set.white : cl((map.getZoom() - 8) / .5, 0, 1)); gl.uniform1f(U.dark, cl((4 - e) / 8, 0, 1)); } gl.uniform2f(U.span, ...spanOf(t)); gl.uniform3f(U.ink, ...(t.set.white ? ground() === 'night' ? [.62, .68, .8] : [1, 1, 1] : document.documentElement.dataset.theme === 'light' ? [.36, .43, .5] : [1, 1, 1])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
}
map.on('zoomstart', () => glc.style.opacity = 0).on('zoomend', () => { glc.style.opacity = 1; region(); dirty = true; }).on('moveend', () => region()).on('move resize', () => dirty = true);

/* ---------- Timeline ---------- */
const pct = t => (t - t0) / (t1 - t0) * 100;
const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l14 8-14 8z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>' };
function setPlay(x) { playing = x; $('play').innerHTML = ICON[x ? 'pause' : 'play']; $('play').setAttribute('aria-label', tr(x ? 'pause' : 'play')); fade = 1; hold = 0; dirty = true; }
function rail() { const k = $('rail'); k.textContent = ''; const g = tracks[0] ? tracks[0].frames : []; g.forEach((f, i) => { if (!f.tex) return; const e = el('i'), n = g[i + 1] ? g[i + 1].t : t1; e.style.left = pct(f.t) + '%'; e.style.width = pct(n) - pct(f.t) + .3 + '%'; e.style.background = f.future ? 'var(--now)' : 'var(--past)'; k.append(e); }); }
function ticks() {
  const k = $('ticks'); k.textContent = ''; const span = (t1 - t0) / HR, wide = k.clientWidth > 520, st = span > 10 ? (wide ? 2 : 4) : wide ? 1 : 2;
  for (let t = nextHour(t0); t <= t1; t += HR) { if (local(t).hour % st) continue; const p = pct(t); if (p < 2 || p > 98) continue; const e = el('span', '', fHr(t)); e.style.left = p + '%'; k.append(e); }
  const n = pct(Date.now()); $('nowline').style.left = n + '%'; $('nowline').hidden = n < 0 || n > 100; bars(); rail();
}
const rainColor = r => r < .1 ? '#5ca8cd' : r < .3 ? '#34be6e' : r < .6 ? '#fadc32' : r < 1 ? '#ff9c20' : '#f03e28';
function bars() { const k = $('bars'); k.textContent = ''; if (!near) return; near.time.forEach((s, i) => { const t = s * 1000, v = near.precipitation[i]; if (!v || t <= Date.now() || t - 15 * MIN < t0 || t > t1 + MIN) return; const rate = v * 4, e = el('i'); e.style.left = `calc(${pct(t - 15 * MIN)}% + 1px)`; e.style.width = `calc(${pct(t) - pct(t - 15 * MIN)}% - 2px)`; e.style.height = cl(Math.sqrt(rate / 1.2) * 100, 8, 100) + '%'; e.style.background = rainColor(rate); k.append(e); }); }
function legend() {
  const g = $('legend'), ir = mode === 'ir'; g.textContent = ''; const dusk = ground() === 'night'; g.hidden = mode === 'geo' && !dusk && side() !== 'Himawari' && map.getZoom() < 8.5; if (mode === 'geo') { g.append(el('span', '', tr(dusk ? 'nightMix' : 'photoMix'))); return; } const i = el('i'), p = el('p');
  i.style.background = `linear-gradient(90deg,${(ir ? METEO[side()] ? ['transparent', '#8d9aa3', '#fff'] : ['transparent', '#c9d1d6', '#fff', '#00c8f0', '#0a2bb0', '#00e600', '#ffee00', '#ff8a00'] : RAIN.slice(1, 10).map(c => `rgb(${c.slice(1, 4)})`)).join()})`;
  (ir ? [tr('lowC'), tr('highC')] : [tr('light'), tr('moderate'), tr('heavy')]).forEach(x => p.append(el('span', '', x))); g.append(i, p);
}
let lastClock = '', lastHour = 0;
function hud() {
  $('scrub').value = pct(cur) * 10; const c = fClock(Math.round(cur / (5 * MIN)) * 5 * MIN);
  if (c !== lastClock) {
    lastClock = c; $('clock').textContent = c; const now = Date.now(), fu = cur > now, d = Math.round(Math.abs(cur - now) / MIN / 5) * 5, s = d >= 60 ? `${Math.floor(d / 60)} ${tr('h')}${d % 60 ? ` ${d % 60} ${tr('min')}` : ''}` : `${d} ${tr('min')}`;
    $('kind').className = fu ? 'f' : ''; $('kind').textContent = d < 5 ? tr('now') : tr(fu ? 'ahead' : 'ago', { s }); $('scrub').setAttribute('aria-valuetext', c);
    const i = near ? near.time.findIndex(x => x * 1000 >= cur) : -1, r = i < 0 ? null : near.precipitation[i] * 4; $('here').textContent = r == null || !fu ? '' : tr(r < .004 ? 'here0' : r < .1 ? 'here1' : r < .3 ? 'here2' : r < 1 ? 'here3' : 'here4'); values(); mark();
  }
  const h = Math.floor(cur / HR); if (h !== lastHour) { lastHour = h; chips(); }
}

/* ---------- Wind flow and city labels ---------- */
const CITIES = [['Los Angeles', 34.05, -118.24], ['Santa Barbara', 34.42, -119.7], ['Santa Clarita', 34.39, -118.54], ['Palmdale', 34.58, -118.12], ['San Bernardino', 34.11, -117.29], ['Irvine', 33.68, -117.83], ['Palm Springs', 33.83, -116.55], ['San Diego', 32.72, -117.16], ['Bakersfield', 35.37, -119.02], ['Barstow', 34.9, -117.02], ['Oxnard', 34.2, -119.18], ['Avalon', 33.34, -118.33], ['Fresno', 36.74, -119.79], ['San Luis Obispo', 35.28, -120.66], ['Monterey', 36.6, -121.89], ['San Jose', 37.34, -121.89], ['San Francisco', 37.77, -122.42], ['Sacramento', 38.58, -121.49], ['Redding', 40.59, -122.39], ['Eureka', 40.8, -124.16], ['Reno', 39.53, -119.81], ['Las Vegas', 36.17, -115.14], ['Yuma', 32.69, -114.63], ['Phoenix', 33.45, -112.07], ['Flagstaff', 35.2, -111.65], ['Tucson', 32.22, -110.97], ['Salt Lake City', 40.76, -111.89], ['St. George', 37.1, -113.58], ['Boise', 43.62, -116.2], ['Portland', 45.52, -122.68], ['Eugene', 44.05, -123.09], ['Seattle', 47.61, -122.33], ['Spokane', 47.66, -117.43], ['Missoula', 46.87, -113.99], ['Billings', 45.78, -108.5], ['Albuquerque', 35.08, -106.65], ['El Paso', 31.76, -106.49], ['Denver', 39.74, -104.99], ['Cheyenne', 41.14, -104.82], ['Rapid City', 44.08, -103.23], ['Bismarck', 46.81, -100.78], ['Fargo', 46.88, -96.79], ['Minneapolis', 44.98, -93.27], ['Duluth', 46.79, -92.1], ['Omaha', 41.26, -95.93], ['Des Moines', 41.59, -93.62], ['Kansas City', 39.1, -94.58], ['Wichita', 37.69, -97.34], ['Oklahoma City', 35.47, -97.52], ['Amarillo', 35.22, -101.83], ['Dallas', 32.78, -96.8], ['Austin', 30.27, -97.74], ['San Antonio', 29.42, -98.49], ['Houston', 29.76, -95.37], ['Corpus Christi', 27.8, -97.4], ['New Orleans', 29.95, -90.07], ['Little Rock', 34.75, -92.29], ['Memphis', 35.15, -90.05], ['St. Louis', 38.63, -90.2], ['Milwaukee', 43.04, -87.91], ['Chicago', 41.88, -87.63], ['Indianapolis', 39.77, -86.16], ['Detroit', 42.33, -83.05], ['Cleveland', 41.5, -81.69], ['Columbus', 39.96, -83], ['Cincinnati', 39.1, -84.51], ['Louisville', 38.25, -85.76], ['Nashville', 36.16, -86.78], ['Birmingham', 33.52, -86.8], ['Mobile', 30.69, -88.04], ['Atlanta', 33.75, -84.39], ['Charlotte', 35.23, -80.84], ['Raleigh', 35.78, -78.64], ['Charleston', 32.78, -79.93], ['Jacksonville', 30.33, -81.66], ['Orlando', 28.54, -81.38], ['Tampa', 27.95, -82.46], ['Miami', 25.76, -80.19], ['Richmond', 37.54, -77.44], ['Washington', 38.91, -77.04], ['Baltimore', 39.29, -76.61], ['Philadelphia', 39.95, -75.17], ['Pittsburgh', 40.44, -79.99], ['New York', 40.71, -74.01], ['Albany', 42.65, -73.75], ['Buffalo', 42.89, -78.88], ['Hartford', 41.76, -72.67], ['Boston', 42.36, -71.06], ['Burlington', 44.48, -73.21], ['Portland ME', 43.66, -70.26],
  ['Mumbai', 19.08, 72.88], ['Pune', 18.52, 73.86], ['Nashik', 20, 73.79], ['Nagpur', 21.15, 79.09], ['Aurangabad', 19.88, 75.34], ['Kolhapur', 16.7, 74.24], ['Solapur', 17.66, 75.91], ['Ratnagiri', 16.99, 73.3], ['Goa', 15.49, 73.83], ['Surat', 21.17, 72.83], ['Ahmedabad', 23.02, 72.57], ['Rajkot', 22.3, 70.8], ['Indore', 22.72, 75.86], ['Bhopal', 23.26, 77.41], ['Jaipur', 26.91, 75.79], ['Jodhpur', 26.24, 73.02], ['Udaipur', 24.59, 73.71], ['Delhi', 28.61, 77.21], ['Chandigarh', 30.73, 76.78], ['Amritsar', 31.63, 74.87], ['Srinagar', 34.08, 74.8], ['Dehradun', 30.32, 78.03], ['Lucknow', 26.85, 80.95], ['Varanasi', 25.32, 82.97], ['Patna', 25.59, 85.14], ['Ranchi', 23.34, 85.31], ['Kolkata', 22.57, 88.36], ['Guwahati', 26.14, 91.74], ['Bhubaneswar', 20.3, 85.82], ['Raipur', 21.25, 81.63], ['Visakhapatnam', 17.69, 83.22], ['Hyderabad', 17.39, 78.49], ['Vijayawada', 16.51, 80.65], ['Bengaluru', 12.97, 77.59], ['Mysuru', 12.3, 76.64], ['Mangaluru', 12.91, 74.86], ['Hubballi', 15.36, 75.12], ['Chennai', 13.08, 80.27], ['Coimbatore', 11.02, 76.96], ['Madurai', 9.93, 78.12], ['Kochi', 9.93, 76.27], ['Thiruvananthapuram', 8.52, 76.94],
  ['Karachi', 24.86, 67], ['Lahore', 31.55, 74.34], ['Kathmandu', 27.72, 85.32], ['Dhaka', 23.81, 90.41], ['Colombo', 6.93, 79.85], ['Dubai', 25.2, 55.27], ['Singapore', 1.35, 103.82], ['Bangkok', 13.76, 100.5], ['Kuala Lumpur', 3.14, 101.69], ['Jakarta', -6.21, 106.85], ['Manila', 14.6, 120.98], ['Hong Kong', 22.32, 114.17], ['Taipei', 25.03, 121.57], ['Shanghai', 31.23, 121.47], ['Beijing', 39.9, 116.41], ['Seoul', 37.57, 126.98], ['Tokyo', 35.68, 139.69], ['Osaka', 34.69, 135.5], ['Sydney', -33.87, 151.21], ['Melbourne', -37.81, 144.96], ['Brisbane', -27.47, 153.03], ['Perth', -31.95, 115.86], ['Auckland', -36.85, 174.76], ['London', 51.51, -.13], ['Manchester', 53.48, -2.24], ['Edinburgh', 55.95, -3.19], ['Dublin', 53.35, -6.26], ['Paris', 48.86, 2.35], ['Lyon', 45.76, 4.84], ['Brussels', 50.85, 4.35], ['Amsterdam', 52.37, 4.9], ['Cologne', 50.94, 6.96], ['Frankfurt', 50.11, 8.68], ['Hamburg', 53.55, 9.99], ['Berlin', 52.52, 13.41], ['Munich', 48.14, 11.58], ['Zurich', 47.37, 8.54], ['Vienna', 48.21, 16.37], ['Prague', 50.08, 14.44], ['Warsaw', 52.23, 21.01], ['Copenhagen', 55.68, 12.57], ['Stockholm', 59.33, 18.07], ['Oslo', 59.91, 10.75], ['Helsinki', 60.17, 24.94], ['Madrid', 40.42, -3.7], ['Barcelona', 41.39, 2.17], ['Lisbon', 38.72, -9.14], ['Rome', 41.9, 12.5], ['Milan', 45.46, 9.19], ['Athens', 37.98, 23.73], ['Istanbul', 41.01, 28.98], ['Cairo', 30.04, 31.24], ['Nairobi', -1.29, 36.82], ['Lagos', 6.52, 3.38], ['Johannesburg', -26.2, 28.05], ['Cape Town', -33.92, 18.42], ['Toronto', 43.65, -79.38], ['Montreal', 45.5, -73.57], ['Vancouver', 49.28, -123.12], ['Calgary', 51.05, -114.07], ['Mexico City', 19.43, -99.13], ['Guadalajara', 20.67, -103.35], ['Monterrey', 25.69, -100.32], ['Bogota', 4.71, -74.07], ['Lima', -12.05, -77.04], ['Santiago', -33.45, -70.67], ['Buenos Aires', -34.6, -58.38], ['Sao Paulo', -23.55, -46.63], ['Rio de Janeiro', -22.91, -43.17]];
const OM = 'https://api.open-meteo.com/v1/forecast?timeformat=unixtime&wind_speed_unit=mph&temperature_unit=fahrenheit&precipitation_unit=inch&';
let grid = null, city = null, shown = [], cityKey = '', pt = null, near = null, models = null, loc = { lat: 34.05, lon: -118.24 };
/* Rain forecast: a blend of several models, turned into a chance of rain. The weights come from a fit to hourly airport
   reports in 2026 (India June to September, elsewhere August to December), with separate weights for India, the US and the rest. */
const BLEND = ['ecmwf_aifs025_single', 'ecmwf_ifs025', 'icon_global', 'ukmo_global_deterministic_10km', 'jma_gsm', 'ncep_aigfs025'], BLEND_US = [...BLEND, 'ncep_hrrr_conus', 'ncep_nbm_conus'], WARMTH = ['ecmwf_ifs', 'ecmwf_aifs025_single', 'icon_global', 'ncep_gfs013', 'ukmo_global_deterministic_10km'];
const FIT = { india: { w: [-.183, .83, .11, .119, .202, -.002, .283], cut: .25 }, us: { w: [1.923, .996, .438, .182, .365, .199, -.274, .651, .189], cut: .2 }, world: { w: [1.593, .83, .403, .243, .512, .316, -.169], cut: .25 } };
const fitFor = (la, lo) => la > 24 && la < 50 && lo > -125.5 && lo < -66 ? 'us' : la > 6 && la < 37 && lo > 68 && lo < 98 ? 'india' : 'world';
// h holds one array per model; unit turns its values into millimeters. Returns, for each hour, the chance, the likely
// amount (zero when rain is unlikely) and a version that fades in gently for the map.
function blend(h, where, unit = 1) {
  const names = where === 'us' ? BLEND_US : BLEND, { w, cut } = FIT[where], rows = names.map(n => h['precipitation_' + n] || []);
  return h.time.map((t, i) => {
    const v = rows.map(a => a[i] == null ? null : a[i] * unit), have = v.filter(x => x != null); if (have.length < 3) return null;
    const logs = have.reduce((s, x) => s + Math.log(.1 + x), 0) / have.length, z = v.reduce((s, x, k) => s + w[k + 1] * (x == null ? logs : Math.log(.1 + x)), w[0]), p = 1 / (1 + Math.exp(-z));
    const q = cl((p / cut - .7) / .3, 0, 1), mm = have.reduce((s, x) => s + x, 0) / have.length * q; return { p, mm: p >= cut ? Math.max(mm, .12) : 0, soft: mm };
  });
}
// Rewrite a 15 minute series (inches) with the blend. In the US the HRRR model keeps its timing within the hour.
function refine(m15, time, b, where) {
  const at = new Map(time.map((t, i) => [t, b[i]])), sums = new Map(), hour = t => Math.ceil(t / 3600) * 3600; m15.time.forEach((t, i) => sums.set(hour(t), (sums.get(hour(t)) || 0) + (m15.precipitation[i] || 0) * 25.4));
  return { time: m15.time, precipitation: m15.precipitation.map((v, i) => {
    const t = m15.time[i], k = hour(t), c = at.get(k); if (!c) return v; if (!c.mm) return 0; const s = sums.get(k);
    if (where === 'us') return (s > .1 ? (v || 0) * cl(c.mm / s, .5, 2) : c.mm / 4 / 25.4);
    const x = (t - 450 - (k - 1800)) / 3600, n = at.get(k + (x < 0 ? -3600 : 3600)); return (c.mm * (1 - Math.abs(x)) + (n ? n.mm : c.mm) * Math.abs(x)) / 4 / 25.4;
  }) };
}
const uv = (s, d) => [-s * Math.sin(d * Math.PI / 180), s * Math.cos(d * Math.PI / 180)];
async function loadCity() {
  if (!$('chipS').value) return; const b = map.getBounds(), pick = CITIES.filter(c => b.contains([c[1], c[2]])).slice(0, 24), k = pick.map(c => c[0]).join() + Math.floor(Date.now() / (10 * MIN));
  if (!pick.length || k === cityKey) return; cityKey = k;
  try { const a = [await getJSON(OM + `latitude=${pick.map(x => x[1])}&longitude=${pick.map(x => x[2])}&hourly=temperature_2m,wind_gusts_10m,precipitation&past_hours=5&forecast_hours=17`)].flat(); if (k === cityKey) { shown = pick; city = a.map(x => x.hourly); chips(); } } catch (e) { cityKey = ''; }
}
async function loadWind(force) {
  if (!windOn) return; const b = map.getBounds(), s = b.getSouth(), n = b.getNorth(), w = b.getWest(), e = b.getEast();
  if (!force && grid && s >= grid.la && n <= grid.la + 6 * grid.dla && w >= grid.lo && e <= grid.lo + 7 * grid.dlo && (n - s) * 3 > 6 * grid.dla) return;
  const dla = (n - s) * 1.4 / 6, dlo = (e - w) * 1.4 / 7, la = (s + n) / 2 - 3 * dla, lo = (w + e) / 2 - 3.5 * dlo, g = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 8; j++) g.push([(la + i * dla).toFixed(2), (lo + j * dlo).toFixed(2)]);
  try { const d = await getJSON(OM + `latitude=${g.map(x => x[0])}&longitude=${g.map(x => x[1])}&hourly=wind_speed_10m,wind_direction_10m&past_hours=5&forecast_hours=17`); grid = { la, lo, dla, dlo, t: d[0].hourly.time.map(x => x * 1000), v: d.map(p => p.hourly.time.map((_, i) => uv(p.hourly.wind_speed_10m[i], p.hourly.wind_direction_10m[i]))) }; } catch (err) { $('status').textContent = tr('windDown'); }
}
let moveT; map.on('moveend', () => { clearTimeout(moveT); moveT = setTimeout(() => { loadCity(); loadWind(); }, 500); });
const chipL = L.layerGroup().addTo(map);
function at(h, k, t) { if (!h) return null; const i = h.time.indexOf(Math.floor(t / HR) * 3600 + (k === 'precipitation' || k === 'chance' ? 3600 : 0)); return i < 0 ? null : h[k][i]; }
function chips() { chipL.clearLayers(); const m = $('chipS').value; if (!m || !city) return; shown.forEach((c, i) => { const v = at(city[i], { t: 'temperature_2m', g: 'wind_gusts_10m', p: 'precipitation' }[m], cur); if (v == null) return; const w = m === 't' ? 38 : 70; L.marker([c[1], c[2]], { interactive: false, icon: L.divIcon({ className: 'chip', html: m === 't' ? fT(v) : m === 'g' ? fW(v) : fP(v), iconSize: [w, 24], iconAnchor: [w / 2, 30] }) }).addTo(chipL); }); }
const wc = $('wind'), wx = wc.getContext('2d'); let windOn = false, parts = [];
function sizeWind() { const r = Math.min(devicePixelRatio || 1, 2); wc.width = wc.clientWidth * r; wc.height = wc.clientHeight * r; wx.setTransform(r, 0, 0, r, 0, 0); parts = []; }
map.on('movestart zoomstart', () => { wx.clearRect(0, 0, wc.width, wc.height); parts = []; });
function windAt(la, lo, f) { const y = cl((la - grid.la) / grid.dla, 0, 5.999), x = cl((lo - grid.lo) / grid.dlo, 0, 6.999), a = Math.floor(y), b = Math.floor(x), p = y - a, q = x - b, i = Math.floor(f), r = f - i, o = [0, 0]; [[a, b, (1 - p) * (1 - q)], [a, b + 1, (1 - p) * q], [a + 1, b, p * (1 - q)], [a + 1, b + 1, p * q]].forEach(([m, n, w]) => { const s = grid.v[m * 8 + n], u = s[i], v = s[Math.min(i + 1, s.length - 1)]; o[0] += w * (u[0] * (1 - r) + v[0] * r); o[1] += w * (u[1] * (1 - r) + v[1] * r); }); return o; }
function wind(dt) {
  if (!windOn || !grid) return; const W = wc.clientWidth, H = wc.clientHeight, N = Math.min(1000, W * H / 1100), f = cl((cur - grid.t[0]) / HR, 0, grid.t.length - 1);
  wx.globalCompositeOperation = 'destination-in'; wx.fillStyle = `rgba(0,0,0,${Math.exp(-dt * 2.6)})`; wx.fillRect(0, 0, W, H); wx.globalCompositeOperation = 'source-over';
  const nw = map.containerPointToLatLng([0, 0]), se = map.containerPointToLatLng([W, H]); wx.lineWidth = 1.2; wx.strokeStyle = document.documentElement.dataset.theme === 'light' ? 'rgba(20,45,65,.55)' : 'rgba(255,255,255,.55)'; wx.beginPath();
  while (parts.length < N) parts.push([Math.random() * W, Math.random() * H, Math.random() * 4]);
  parts.forEach(p => { const v = windAt(nw.lat + (se.lat - nw.lat) * p[1] / H, nw.lng + (se.lng - nw.lng) * p[0] / W, f); wx.moveTo(p[0], p[1]); p[0] += v[0] * dt * 2.6; p[1] += v[1] * dt * 2.6; wx.lineTo(p[0], p[1]); p[2] -= dt; if (p[2] < 0 || p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) { p[0] = Math.random() * W; p[1] = Math.random() * H; p[2] = 2 + Math.random() * 3; } }); wx.stroke();
}

/* ---------- Forecast for the chosen spot ---------- */
const pin = L.marker([loc.lat, loc.lon], { icon: L.divIcon({ className: 'pin', iconSize: [18, 18] }), alt: 'Your spot', keyboard: false }).addTo(map);
const MODELS = [['ncep_hrrr_conus', 'HRRR', '#6cc0ec', ''], ['ecmwf_ifs025', 'European', '#ff9a4d', '7 3'], ['ecmwf_aifs025_single', 'European AI', '#f2d35e', '4 2'], ['ncep_gfs013', 'GFS', '#3cc49a', '2 3'], ['icon_global', 'German ICON', '#e889b5', '9 3 2 3']];
let placeId = 0, active = null, state = 'CA', days = null, lastAlerts = null;
function setTZ(z) { if (z === TZ) return; TZ = z; lastClock = ''; if (V) ticks(); drawChart(); if (near) headline(); }
function title() { $('place').textContent = active.live ? tr(active.near ? 'yourNear' : 'yours', { c: active.near }) : active.name || `${active.lat.toFixed(2)}, ${active.lon.toFixed(2)}`; drawPlaces(); }
const maybeUS = (la, lo) => la > 24 && la < 50 && lo > -125.5 && lo < -66 || la > 51 && lo < -129 || la > 18 && la < 23 && lo < -154 && lo > -161 || la > 17.5 && la < 18.8 && lo > -68 && lo < -64;
function closest(p) { let b = null, d = 60; CITIES.forEach(c => { const k = Math.hypot((c[1] - p.lat) * 111, (c[2] - p.lon) * 111 * Math.cos(p.lat * Math.PI / 180)); if (k < d) { d = k; b = c[0]; } }); return b; }
function setUS(p, v) { const was = p.us; p.us = v; if (was !== v) { repaint(); if (!v) { warnL.clearLayers(); state = ''; } } }
// A place is { lat, lon, name, tz, live }.
function setPlace(p, quiet) {
  const id = ++placeId, ok = () => id === placeId; active = p; loc = { lat: +p.lat.toFixed(4), lon: +p.lon.toFixed(4) }; pin.setLatLng([p.lat, p.lon]); const ll = `latitude=${loc.lat}&longitude=${loc.lon}`;
  if (p.tz) setTZ(p.tz); if (p.us === undefined && !maybeUS(p.lat, p.lon)) setUS(p, false);
  if (!quiet) { $('headline').textContent = tr('checking'); $('sub').textContent = ''; $('alertbar').textContent = $('tips').textContent = ''; $('days').textContent = $('alerts').textContent = $('spread').textContent = tr('wait'); $('nwsT').textContent = $('key').textContent = $('chart').innerHTML = ''; CX = pt = raw = near = models = days = null; lastAlerts = null; bars(); title(); }
  const where = fitFor(loc.lat, loc.lon), many = getJSON(OM + ll + '&hourly=precipitation,temperature_2m&past_hours=5&forecast_hours=49&models=' + [...new Set([...(where === 'us' ? BLEND_US : BLEND), ...WARMTH, ...MODELS.map(m => m[0])])]).then(j => j.hourly);
  getJSON(OM + ll + '&minutely_15=precipitation&past_minutely_15=20&forecast_minutely_15=62&hourly=temperature_2m,wind_gusts_10m,precipitation&past_hours=5&forecast_hours=49').then(async j => {
    const h = await many.catch(() => null); if (!ok()) return; pt = j.hourly; let m15 = j.minutely_15;
    if (h) {
      const b = blend(h, where, 25.4), k = new Map(h.time.map((t, i) => [t, i])), avg = i => { const v = WARMTH.map(n => (h['temperature_2m_' + n] || [])[i]).filter(x => x != null); return v.length > 2 ? v.reduce((a, x) => a + x, 0) / v.length : null; };
      if (b.filter(Boolean).length > 20) { m15 = refine(m15, h.time, b, where); pt.chance = pt.time.map(t => (b[k.get(t)] || {}).p ?? null); pt.precipitation = pt.time.map((t, i) => b[k.get(t)] ? b[k.get(t)].mm / 25.4 : pt.precipitation[i]); pt.temperature_2m = pt.time.map((t, i) => avg(k.get(t)) ?? pt.temperature_2m[i]); }
    }
    raw = near = m15; probeKey = ''; lastClock = ''; bars(); headline(); values(); const o = outlook(near); if (o && !p.live && !saved.some(q => same(q, p))) { info.set(pkey(p), { kind: o.kind, mins: o.mins, temp: at(pt, 'temperature_2m', Date.now()), turn: nextChange(pt.time, pt.precipitation, false) }); drawPlaces(); } if (V && framesOf(V).every(done)) checkSpot();
  }).catch(() => ok() && !quiet && ($('headline').textContent = tr('shortDown')));
  many.then(h => { if (ok()) { models = Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v.slice(5)])); drawChart(); } }).catch(() => ok() && ($('spread').textContent = tr('modelsDown')));
  const world = () => { setUS(p, false); const had = !!p.tz; if (had) { loadIndia(id, quiet); loadAlerts(quiet); } if (!p.name || p.live) { const c = closest(p); if (c) { p.near = c; if (!p.live) p.name = `Near ${c}`; } if (!quiet) title(); }
    return getJSON(`https://api.open-meteo.com/v1/forecast?${ll}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto&forecast_days=7`).then(j => { if (ok()) { setTZ(j.timezone); days = { world: true, d: j.daily }; showDays(); if (!had) { loadIndia(id, quiet); loadAlerts(quiet); } } }); };
  const us = async () => { $('inRow').hidden = true; let j; try { j = await getJSON(`https://api.weather.gov/points/${loc.lat},${loc.lon}`); } catch (e) { if (e.final && ok()) return world(); throw e; }
    if (!ok()) return; setUS(p, true); loadAlerts(quiet); const q = j.properties, c = q.relativeLocation && q.relativeLocation.properties; if (q.timeZone) setTZ(q.timeZone);
    if (c) { if (!p.name || p.live) { p.near = `${c.city}, ${c.state}`; if (!p.live) p.name = 'Near ' + p.near; title(); } if (c.state !== state) { state = c.state; warnings(); } }
    const f = await getJSON(q.forecast); if (ok()) { days = { d: f.properties }; showDays(); } };
  (p.us === false ? world() : us()).catch(() => ok() && !quiet && ($('days').textContent = tr('daysDown')));
}
/* The model can miss what is already falling. Read the radar at the chosen spot and let it lead for the next 2 hours. */
let raw = null, probeKey = '', probes = null;
function checkSpot() {
  const t = V && mode === 'radar' && V.tracks[0], L = t && t.last; if (!raw || !L || !L.tex) return; const k = [L.id, placeId, raw.time[0]].join(); if (k === probeKey) return;
  const p = map.project([loc.lat, loc.lon], t.z), x = (p.x / 256 - t.x) / t.cols, y = (p.y / 256 - t.y) / t.rows; if (x < .01 || y < .01 || x > .99 || y > .99) return; probeKey = k;
  const fs = t.frames.filter(f => f.tex && (f === L || f.blend && f.t < L.t + 130 * MIN)); probes = { k, L: L.t, ts: fs.map(f => f.t) }; worker.postMessage({ probe: k, x, y, last: L.id, ids: fs.map(f => f.id) });
}
function measured(m) {
  if (!probes || m.probe !== probes.k || m.probe !== probeKey || !raw || !m.seen) return; const ts = probes.ts, rate = t => { let i = 0; while (i < ts.length - 2 && ts[i + 1] <= t) i++; const j = Math.min(i + 1, ts.length - 1), q = ts[j] > ts[i] ? cl((t - ts[i]) / (ts[j] - ts[i]), 0, 1) : 0, z = (m.v[i] || 0) * (1 - q) + (m.v[j] || 0) * q; return z < 17 ? 0 : (10 ** (Math.min(z, 53) / 10) / 200) ** .625 / 25.4 / 4; };
  near = { time: raw.time, precipitation: raw.precipitation.map((v, i) => { const mid = raw.time[i] * 1000 - 7.5 * MIN, lead = (mid - probes.L) / MIN; const k = cl((lead - 30) / 90, 0, 1); return lead < -20 || k === 1 ? v : rate(mid) * (1 - k) + (v || 0) * k; }) };
  lastClock = ''; bars(); headline(); const o = outlook(near), e = info.get(pkey(active)); if (o && e) { e.kind = o.kind; e.mins = o.mins; drawPlaces(); }
}
let alertSig = '';
function loadAlerts(quiet) {
  const id = placeId; if (!quiet) alertSig = ''; if (active.us === false) { lastAlerts = null; worldAlerts(); return; }
  getJSON(`https://api.weather.gov/alerts/active?point=${loc.lat},${loc.lon}`).then(j => {
    if (id !== placeId) return; const a = j.features.filter(f => !(Date.parse(f.properties.ends || f.properties.expires) < Date.now())), sig = 'x' + a.map(f => f.properties.id).join();
    if (sig !== alertSig) { alertSig = sig; lastAlerts = a; showAlerts(a); }
  }).catch(() => { if (id === placeId && !quiet) $('alerts').textContent = tr('alertsDown'); });
}
/* SACHET, the national alert feed, can't be read from a browser. A scheduled job in the repo copies it to a small file
   with each warning's outline. If that copy is missing or over 2 hours old, say so instead of showing "no warnings". */
// Warning names arrive in English. Translate the common ones and leave the rest as written.
const HAZARD = [[/fog/i, 'घना कोहरा', 'दाट धुके'], [/thunder/i, 'आंधी-तूफान', 'वादळी पाऊस'], [/lightning/i, 'आकाशीय बिजली', 'वीज पडण्याचा धोका'], [/hail/i, 'ओलावृष्टि', 'गारपीट'], [/cyclon/i, 'चक्रवात', 'चक्रीवादळ'], [/rain/i, 'बारिश', 'पाऊस'], [/flood/i, 'बाढ़', 'पूर'], [/heat/i, 'लू', 'उष्णतेची लाट'], [/cold/i, 'शीत लहर', 'थंडीची लाट'], [/landslide/i, 'भूस्खलन', 'दरड कोसळणे'], [/avalanche/i, 'हिमस्खलन', 'हिमस्खलन'], [/snow/i, 'बर्फबारी', 'बर्फवृष्टी']];
const hazard = e => { const i = { hi: 1, mr: 2 }[lang], h = i && HAZARD.find(x => x[0].test(e)); return h ? h[i] : e; };
const SACHET = 'https://raw.githubusercontent.com/rohanbaba/rimjhim/alerts/india.json';
let india = null, indiaAt = 0;
const within = (la, lo, g) => { let c = false; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i] / 100 > la !== g[j] / 100 > la && lo < (g[j + 1] - g[i + 1]) / 100 * (la - g[i] / 100) / ((g[j] - g[i]) / 100) + g[i + 1] / 100) c = !c; return c; };
async function indiaAlerts(id, quiet) {
  if (!india || Date.now() - indiaAt > 5 * MIN) try { india = await getJSON(SACHET, 2); indiaAt = Date.now(); } catch (e) { if (!india) india = null; } if (id === placeId) drawIndiaAlerts();
}
function drawIndiaAlerts() {
  const b = $('alerts'), link = (t, u) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; }, mausam = () => link('mausam.imd.gov.in', 'https://mausam.imd.gov.in/'), end = k => { const p = el('p'); p.append(k + ' ', mausam(), ' \u00b7 ', link('sachet.ndma.gov.in', 'https://sachet.ndma.gov.in/')); b.append(p, el('p', '', tr('emergency'))); };
  if (!india || Date.now() - india.updated > 2 * HR) { b.textContent = $('alertbar').textContent = ''; $('t-al').textContent = tr('alerts'); end(tr('inDown')); return; }
  const now = Date.now(), pick = { hi: ['hi', 'mr', 'en'], mr: ['mr', 'hi', 'en'], hg: ['en', 'hi'], en: ['en', 'hi'] }[lang], a = india.alerts.filter(x => x.until > now && x.area.some(g => within(loc.lat, loc.lon, g))).map(x => ({ properties: { event: hazard(x.event), severity: x.severity, ends: x.until, description: (pick.map(k => x.text[k]).find(Boolean) || Object.values(x.text)[0] || '') + (x.from ? `\n\n${x.from}` : ''), instruction: '' } })), t = fClock(india.updated);
  showAlerts(a); if (!a.length) b.textContent = ''; b.append(el('p', '', tr(a.length ? 'inSrc' : 'inNone', { t }))); end(tr('inMore'));
}
function worldAlerts() { if (inIndia(TZ)) { indiaAlerts(placeId); return; } const b = $('alerts'), a = el('a', '', 'severeweather.wmo.int'); a.href = 'https://severeweather.wmo.int/'; b.textContent = tr('alertsUS') + ' '; b.append(a); $('alertbar').textContent = ''; $('t-al').textContent = tr('alerts'); }
const wet = x => x[1] >= .0011;
function outlook(m) {
  const now = Date.now() / 1000, a = m.time.map((t, i) => [t, m.precipitation[i] || 0]).filter(x => x[0] > now && x[0] <= now + 6 * 3600); if (!a.length) return null;
  const mins = t => Math.max(5, Math.round((t - 900 - now) / 300) * 5), o = { a, total: a.reduce((s, x) => s + x[1], 0), peak: a.reduce((b, x) => x[1] > b[1] ? x : b, [0, 0]) };
  if (!a.some(wet)) o.kind = 'dry'; else if (wet(a[0])) { o.kind = 'wet'; const e = a.find((x, i) => !wet(x) && !(a[i + 1] && wet(a[i + 1]))); if (e) o.mins = mins(e[0]); } else { o.kind = 'soon'; o.mins = mins(a.find(wet)[0]); }
  return o;
}
// When the next rain starts, or ends, over the next 2 days. Times are the start of an hour, or null if it never happens.
const RAINY = .004;
function nextChange(time, mm, raining) {
  const now = Date.now(), h = time.map((t, i) => ({ a: t * 1000 - HR, v: mm[i] })).filter(x => x.v != null && x.a + HR > now); if (h.length < 20) return undefined;
  const i = h.findIndex((x, k) => raining ? x.v < RAINY && (!h[k + 1] || h[k + 1].v < RAINY) : x.v >= RAINY); return i < 0 ? null : Math.max(h[i].a, now);
}
const when = t => { const n = Date.now(), d = local(t).day; return d === local(n).day && t - n < 24 * HR ? fHr(t) : d === local(n + 24 * HR).day ? tr('tmrw', { t: fHr(t) }) : fAlert(t); };
function headline() {
  const o = outlook(near); if (!o) return; const away = d => d < 60 ? tr('dMin', { n: d }) : d < 90 ? tr('dHour') : tr('dHours', { n: Math.round(d / 30) / 2 }), end = fHr(nearHour(o.a[o.a.length - 1][0] * 1000));
  const turn = pt ? nextChange(pt.time, pt.precipitation, o.kind === 'wet') : undefined; o.turn = turn;
  $('headline').textContent = o.kind === 'soon' ? tr('soon', { d: away(o.mins) }) : o.kind === 'wet' && o.mins ? tr('wetBreak', { d: away(o.mins) }) : turn === undefined ? tr(o.kind === 'dry' ? 'dry6' : 'wetAll') : o.kind === 'dry' ? turn === null ? tr('dry2') : turn - Date.now() < HR ? tr('dry6') : tr('dryUntilT', { t: when(turn) }) : turn === null ? tr('wetLong') : turn - Date.now() < 2 * HR ? tr('wetAll') : tr('wetUntil', { t: when(turn) });
  $('sub').textContent = o.total >= .05 ? tr('subTotal', { a: fP(o.total, true), t: end, p: fHr(nearHour(o.peak[0] * 1000)) }) : o.total > 0 && o.kind !== 'dry' ? tr('subLight', { t: end }) : '';
  const top = pt && pt.chance ? pt.time.reduce((b, t, i) => t * 1000 > Date.now() + 30 * MIN && t * 1000 <= Date.now() + 6.5 * HR && pt.chance[i] > b ? pt.chance[i] : b, 0) : 0, led = near !== raw && o.kind === 'wet';
  if (top && !led) { if (o.kind !== 'dry') $('sub').textContent += ' ' + tr('subChance', { p: pctOf(top) }); else if (top >= .1) $('sub').textContent = tr('subSmall', { p: pctOf(top) }); }
  tips(o);
}
/* India: how it feels, humidity and air quality now, plus heat and thunderstorm lines. Air quality uses India's own
   scale (CPCB: 24 hour average of PM2.5 and PM10) on values from the CAMS model, so it is an area estimate. */
let air = null, sky = null;
const AQ = { pm2_5: [30, 60, 90, 120, 250, 380], pm10: [50, 100, 250, 350, 430, 510] }, AI = [0, 50, 100, 200, 300, 400, 500];
const subIndex = (v, b) => { let i = b.findIndex(x => v <= x); if (i < 0) return 500; const lo = i ? b[i - 1] : 0; return AI[i] + (v - lo) / (b[i] - lo) * (AI[i + 1] - AI[i]); };
function loadIndia(id, quiet) {
  const show = inIndia(TZ); $('inRow').hidden = !show; if (!quiet) { air = sky = null; drawIndia(); } if (!show) return; const ll = `latitude=${loc.lat}&longitude=${loc.lon}&timeformat=unixtime`, ok = () => id === placeId;
  getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?${ll}&hourly=pm2_5,pm10&past_hours=24&forecast_hours=0`).then(j => { if (!ok()) return; const v = Object.entries(AQ).map(([k, b]) => { const a = (j.hourly[k] || []).filter(x => x != null); return a.length >= 16 ? subIndex(a.reduce((s, x) => s + x, 0) / a.length, b) : null; }).filter(x => x != null); air = v.length ? Math.round(Math.max(...v)) : null; drawIndia(); }).catch(() => { });
  getJSON(`https://api.open-meteo.com/v1/forecast?${ll}&current=apparent_temperature,relative_humidity_2m&hourly=apparent_temperature,weather_code&forecast_hours=24&temperature_unit=fahrenheit`).then(j => { if (!ok()) return; sky = j; drawIndia(); headline(); }).catch(() => { });
}
function drawIndia() {
  $('iF').textContent = sky ? fT(sky.current.apparent_temperature) + (metric() ? 'C' : 'F') : '...'; $('iH').textContent = sky ? Math.round(sky.current.relative_humidity_2m) + '%' : '...';
  const b = $('iA'), i = air == null ? -1 : AI.slice(1).findIndex(x => air <= x); b.textContent = i < 0 ? '...' : tr('aq' + i); b.style.color = i < 0 ? '' : ['var(--ok)', 'var(--ok)', 'var(--now)', 'var(--now)', 'var(--bad)', 'var(--bad)'][i]; b.title = i < 0 ? '' : 'AQI ' + air;
}
function indiaTips(row) {
  if (!sky || !inIndia(TZ)) return; const h = sky.hourly, now = Date.now(), at = h.time.map((t, i) => ({ t: t * 1000, f: h.apparent_temperature[i], w: h.weather_code[i] })).filter(x => x.t > now - HR), hot = [];
  for (const x of at) { if (x.f >= 105) { if (hot.length && x.t - hot[hot.length - 1].t > HR) break; hot.push(x); } }
  if (hot.length > 1) row(SUN, tr('hot', { a: fHr(hot[0].t), b: fHr(hot[hot.length - 1].t), t: fT(Math.max(...hot.map(x => x.f))) })); const s = at.find(x => x.w >= 95 && x.t < now + 12 * HR); if (s) row(BOLT, tr('thunder', { a: fHr(s.t) }));
}
/* Two small lines under the headline: the best dry stretch of the day, and chai when rain is close. */
// Rain in the next couple of hours as the headline sees it, so the two never disagree.
const soonRain = s => near ? near.time.reduce((a, t, i) => t > s - 3600 && t <= s && t * 1000 > Date.now() ? a + (near.precipitation[i] || 0) : a, 0) : 0;
function dryWindow() {
  if (!pt) return null; const now = Date.now(), late = local(now).hour >= 19, today = local(now).day, hrs = pt.time.map((s, i) => ({ a: s * 1000 - HR, b: s * 1000, v: pt.precipitation[i] == null ? null : Math.max(pt.precipitation[i], s * 1000 < now + 2.5 * HR ? soonRain(s) : 0) })).filter(h => h.v != null && h.b > now && h.b < now + 34 * HR).filter(h => { const l = local(h.a); return (l.day === today) === !late && l.hour >= 6 && l.hour < 22; });
  if (hrs.length < 2) return null; const runs = []; hrs.forEach(h => { const l = runs[runs.length - 1]; if (h.v < .004) { if (l && l.b === h.a) l.b = h.b; else runs.push({ a: h.a, b: h.b }); } }); const best = runs.sort((x, y) => (y.b - y.a) - (x.b - x.a))[0], day = late ? 'T' : '';
  return !hrs.some(h => h.v >= .004) ? tr('dryAll' + day) : !best || best.b - best.a < HR * 1.5 && hrs.length > 4 ? tr('dryNone' + day) : best.a <= now ? dryWindow.until = tr('dryUntil', { b: fHr(best.b) }) : tr('dryBest' + day, { a: fHr(best.a), b: fHr(best.b) });
}
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.600" fill="var(--now)"/><path d="M12 2v2.600M12 19.400V22M2 12h2.600M19.400 12H22M5 5l1.800 1.800M17.200 17.200L19 19M19 5l-1.800 1.800M6.800 17.200L5 19" stroke="var(--now)" stroke-width="2" stroke-linecap="round"/></svg>';
const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.500 2L5 13.500h5.500L9.500 22 19 10h-6z" fill="var(--now)"/></svg>';
const CHAI = '<svg class="chai" viewBox="0 0 24 24" aria-hidden="true"><path class="st" d="M9 7.500c-1.400-1.500 1.200-2.300 0-4M14 7.500c-1.400-1.500 1.200-2.300 0-4" fill="none" stroke="var(--dim)" stroke-width="1.500" stroke-linecap="round"/><path d="M5.500 10h12.500l-1.600 10.200a1.500 1.500 0 0 1-1.500 1.300H8.600a1.500 1.500 0 0 1-1.500-1.300z" fill="#c8693a"/><path d="M5.500 10h12.500l-.4 2.400H5.900z" fill="#8d4322"/><path d="M6.700 16h10.100" stroke="#e59a6b" stroke-width="1.300"/></svg>';
function tips(o) {
  const k = $('tips'), row = (svg, t) => { const d = el('div', 'tip'); d.innerHTML = svg; d.append(el('span', '', t)); k.append(d); }; k.textContent = ''; const w = dryWindow(), said = o.kind === 'dry' && (o.turn === null || [tr('dryAll'), tr('dryAllT')].includes(w) || w && pt.precipitation.length && w === dryWindow.until); if (w && !said) row(SUN, w); indiaTips(row);
  if (o.kind === 'soon' && o.mins <= 60) row(CHAI, tr('chaiSoon')); else if (o.kind === 'wet' && o.total >= .03) row(CHAI, tr('chaiNow'));
}
function values() { const s = (i, k, f) => { const v = at(pt, k, cur); $(i).textContent = v == null ? '...' : f(v); }; s('vT', 'temperature_2m', v => fT(v) + (metric() ? 'C' : 'F')); s('vG', 'wind_gusts_10m', fW); s('vP', 'precipitation', v => fP(v));
  // Show the chance once the forecast, not the radar, is in charge.
  const c = at(pt, 'chance', cur), amt = at(pt, 'precipitation', cur), led = near && near !== raw, soon = Date.now() + (led ? 75 : 0) * MIN; if (c != null && cur > soon) { $('vP').textContent = pctOf(c) + '%'; $('vPl').textContent = amt > .004 ? tr('chanceAmt', { a: fP(amt) }) : tr('chance'); } else $('vPl').textContent = tr('rainHr'); }
const pctOf = p => Math.min(95, Math.round(p * 20) * 5);
function showAlerts(a) {
  const b = $('alerts'), top = $('alertbar'), rank = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 }; b.textContent = top.textContent = ''; $('t-al').textContent = tr('alerts') + (a.length ? ` (${a.length})` : ''); if (!a.length) { b.textContent = tr('noAlerts'); return; }
  const ps = a.map(x => x.properties).sort((x, y) => (rank[x.severity] ?? 4) - (rank[y.severity] ?? 4)), until = p => { const e = p.ends || p.expires; return e ? ' ' + tr('until', { t: fAlert(new Date(e)) }) : ''; };
  const t = el('button', '', ps[0].event + until(ps[0]) + (ps.length > 1 ? tr('more', { n: ps.length - 1 }) : '')); t.onclick = () => tab('t-al'); top.append(t);
  ps.forEach(p => { const d = el('details', /Extreme|Severe/.test(p.severity) ? 'sev' : ''); d.append(el('summary', '', p.event + until(p)), el('p', '', (p.description || '').replace(/([^\n])\n(?!\n|\*|-)/g, '$1 ')), el('p', '', (p.instruction || '').replace(/\n(?!\n)/g, ' '))); b.append(d); });
}
function glyph(s, dayTime) {
  const cloud = '<path d="M8 19a5 5 0 0 1 .6-10A6.5 6.5 0 0 1 21 10.500a4.300 4.300 0 0 1-.4 8.500z" fill="var(--dim)"/>', sun = dayTime ? '<circle cx="14" cy="14" r="6.500" fill="var(--now)"/>' : '<path d="M17 5a9 9 0 1 0 6 13A8 8 0 0 1 17 5z" fill="var(--now)"/>', small = `<g transform="translate(9 -1) scale(.62)">${sun}</g>`, drops = '<path d="M10 21.500l-1.500 4M15 21.500l-1.500 4M20 21.500l-1.500 4" stroke="var(--past)" stroke-width="2" stroke-linecap="round"/>';
  const rain = /rain|shower|drizzle/i.test(s), storm = /thunder/i.test(s), snow = /snow/i.test(s), clear = /sunny|clear/i.test(s), partly = /partly|mostly|chance|then/i.test(s);
  return `<svg viewBox="0 0 28 28" aria-hidden="true">${storm ? cloud + '<path d="M15 18l-4 6h3l-1 4 5-6h-3l1-4z" fill="var(--now)"/>' : snow ? cloud + '<path d="M10 23h.01M14 25h.01M18 23h.01" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>' : rain ? (clear ? small : '') + cloud + drops : clear && !/partly/i.test(s) ? sun : clear || partly ? small + cloud : cloud}</svg>`;
}
const WMO = c => c === 0 ? 'Sunny' : c === 1 ? 'Mostly sunny' : c === 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c < 50 ? 'Fog' : c < 58 ? 'Drizzle' : c < 68 ? 'Rain' : c < 78 ? 'Snow' : c < 83 ? 'Rain showers' : c < 87 ? 'Snow showers' : 'Thunderstorms';
function showDays() {
  if (!days) return; const b = $('days'), p = days.d; b.textContent = ''; const add = (g, n, small, t, pr) => { const r = el('div', 'day'), i = el('span'), m = el('span', '', n); i.innerHTML = g; m.append(el('small', '', small)); r.append(i, m, t, el('em', '', (pr ?? 0) + '%')); b.append(r); };
  if (days.world) {
    const name = new Intl.DateTimeFormat(LOCALE(), { weekday: 'long', timeZone: 'UTC' });
    p.time.forEach((d, i) => { const w = WMO(p.weather_code[i]), sum = p.precipitation_sum[i], t = el('b', '', fT(p.temperature_2m_max[i])); t.append(el('small', '', fT(p.temperature_2m_min[i]))); add(glyph(w, true), i ? name.format(Date.parse(d + 'T12:00Z')) : tr('today'), tr('w_' + w) + (sum >= .02 ? `, ${fP(sum)}` : ''), t, p.precipitation_probability_max[i]); });
    $('nwsT').textContent = tr('srcWorld'); return;
  }
  p.periods.filter(x => Date.parse(x.endTime) - Date.now() > HR).slice(0, 12).forEach(x => { const amt = (x.detailedForecast.match(/rainfall amounts (.*?) possible/i) || [])[1]; add(glyph(x.shortForecast + (/thunder/i.test(x.detailedForecast) ? ' thunder' : ''), x.isDaytime), x.name, x.shortForecast + (amt && !metric() ? '. Rain ' + amt : ''), el('b', '', fT(x.temperature)), x.probabilityOfPrecipitation.value); });
  $('nwsT').textContent = tr('srcNWS', { t: fClock(new Date(p.updateTime)) });
}
let CX = null;
function drawChart() {
  const s = $('chart'); if (!models) return; const n = models.time.length, mul = metric() ? 25.4 : 1, A = MODELS.map(m => { const v = models['precipitation_' + m[0]] || [], o = [0]; let c = 0; for (let i = 1; i < n; i++) { if (v[i] == null) break; c += v[i] * mul; o.push(c); } return { m, o }; }).filter(x => x.o.length > 3);
  const mx = Math.max(.5 * mul, ...A.flatMap(x => x.o)) * 1.08, X = i => 32 + i / (n - 1) * 302, Y = v => 172 - v / mx * 160, st = [.25, .5, 1, 2, 5, 10, 20, 50, 100, 200].find(x => mx / x <= 5) || 500; let h = '';
  for (let v = 0; v <= mx; v += st) h += `<line x1="32" x2="334" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="26" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--dim)">${+v.toFixed(2)}</text>`;
  [0, 24, 48].forEach(i => { if (i < n) h += `<text x="${X(i)}" y="191" text-anchor="${i ? i > 40 ? 'end' : 'middle' : 'start'}" font-size="11" fill="var(--dim)">${fDay(models.time[i] * 1000)}</text>`; });
  A.forEach(({ m, o }) => h += `<polyline fill="none" stroke="${m[2]}" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="${m[3]}" points="${o.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/>`);
  s.innerHTML = h + '<line id="mk" y1="10" y2="172" stroke="var(--ink)" stroke-dasharray="3 3" visibility="hidden"/>'; CX = { A, X, n };
  const full = A.filter(x => x.o.length >= n - 2).map(x => x.o[x.o.length - 1]), d = metric() ? 0 : 1; $('spread').textContent = full.length ? Math.max(...full).toFixed(d) == 0 ? tr('spread0', { n: full.length }) : tr('spread', { n: full.length, a: Math.min(...full).toFixed(d), b: Math.max(...full).toFixed(d), u: metric() ? 'mm' : tr('inches') }) : '';
  s.setAttribute('aria-label', A.map(x => x.m[1] + ' ' + x.o[x.o.length - 1].toFixed(1)).join(', ')); key();
}
function key(i) { if (!CX) return; const k = $('key'), u = metric() ? ' mm' : ' in', d = metric() ? 0 : 1; k.textContent = ''; CX.A.forEach(({ m, o }) => { const c = el('span'), b = el('i'), j = i == null ? o.length - 1 : i; b.style.background = m[2]; c.append(b, `${m[1]} ${j < o.length ? o[j].toFixed(d) + u : '...'}${i == null && o.length < CX.n - 2 ? ` (${o.length - 1} ${tr('h')})` : ''}`); k.append(c); }); }
function mark(i) { const m = $('mk'); if (!m || !CX || !models) return; const x = i ?? (cur / 1000 - models.time[0]) / 3600; m.setAttribute('visibility', x >= 0 ? 'visible' : 'hidden'); m.setAttribute('x1', CX.X(x)); m.setAttribute('x2', CX.X(x)); }
$('chart').onpointermove = e => { if (!CX) return; const r = $('chart').getBoundingClientRect(), i = cl(Math.round(((e.clientX - r.left) / r.width * 344 - 32) / 302 * (CX.n - 1)), 0, CX.n - 1); mark(i); key(i); };
$('chart').onpointerleave = () => { mark(); key(); };

const warnL = L.layerGroup().addTo(map);
// Outline official US warnings on the map, each with its name. Milder advisories stay in the Alerts tab only.
function warnings() {
  if (!state) return; getJSON('https://api.weather.gov/alerts/active?area=' + state).then(j => {
    warnL.clearLayers(); j.features.filter(f => f.geometry && /Warning$/.test(f.properties.event) && !(Date.parse(f.properties.ends || f.properties.expires) < Date.now())).forEach(f => { const e = f.properties.event; L.geoJSON(f, { interactive: false, style: { color: /Tornado/.test(e) ? '#ff4d4d' : /Flood/.test(e) ? '#ff9d5c' : '#ffd24d', weight: 2, dashArray: '6 5', fillOpacity: .06 } }).bindTooltip(el('span', '', e), { permanent: true, direction: 'center', className: 'warn' }).addTo(warnL); });
  }).catch(() => { });
}
const near7 = () => map.getContainer().classList.toggle('far', map.getZoom() < 7); map.on('zoomend', () => { near7(); legend(); }); near7();

/* ---------- Controls ---------- */
const press = (sel, b) => document.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', x === b));
$('play').onclick = () => setPlay(!playing);
$('scrub').oninput = e => { setPlay(false); cur = t0 + e.target.value / 1000 * (t1 - t0); };
$('nowB').onclick = () => { setPlay(false); cur = cl(Date.now(), t0, t1); };
$('speed').onclick = () => { speed = speed === 4 ? .5 : speed * 2; $('speed').textContent = speed + 'x'; };
document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { ahead = +b.dataset.h; press('[data-h]', b); refresh(false, true); });
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; press('[data-m]', b); failed = false; autoplay(); refresh(false); });
$('chipS').onchange = () => { chips(); loadCity(); }; $('themeS').onchange = e => setTheme(e.target.value, ground());
$('langS').value = lang; $('unitS').value = unitPref;
$('langS').onchange = e => { lang = e.target.value; write('lang', lang); repaint(); }; $('unitS').onchange = e => { unitPref = e.target.value; write('units', unitPref); repaint(); };
// Redraw every word and number after a language, unit or country change.
function repaint() {
  document.documentElement.lang = /hi|mr/.test(lang) ? lang : 'en'; document.querySelectorAll('[data-t]').forEach(e => e.textContent = tr(e.dataset.t)); document.querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-label', tr(e.dataset.l))); $('q').placeholder = tr('search');
  lastClock = ''; if (active) { title(); if (near) headline(); else $('headline').textContent = tr('checking'); values(); drawIndia(); showDays(); drawChart(); if (lastAlerts) showAlerts(lastAlerts); else if (active.us === false) worldAlerts(); } if (V) { ticks(); } legend(); chips(); if (gl) progress(); setSound(soundOn, true);
}
$('windB').onchange = e => { windOn = e.target.checked; wx.clearRect(0, 0, wc.width, wc.height); loadWind(); };
const TABS = ['t-days', 't-tot', 't-al'];
function tab(id) { TABS.forEach(t => { const on = t === id; $(t).setAttribute('aria-selected', on); $(t).tabIndex = on ? 0 : -1; $($(t).getAttribute('aria-controls')).hidden = !on; }); }
TABS.forEach((t, i) => { $(t).onclick = () => tab(t); $(t).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = TABS[(i + d + 3) % 3]; tab(n); $(n).focus(); } }; });
const phone = matchMedia('(max-width: 900px) and (pointer: coarse)'), grip = () => map.dragging[phone.matches ? 'disable' : 'enable'](); grip(); phone.addEventListener('change', grip);
let touch0 = null, hinted = false, hintT;
map.getContainer().addEventListener('touchstart', e => { touch0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; if (!touch0) $('hint').classList.remove('on'); }, { passive: true });
map.getContainer().addEventListener('touchmove', e => {
  if (!phone.matches || !touch0 || e.touches.length > 1) return; const dx = Math.abs(e.touches[0].clientX - touch0.x), dy = Math.abs(e.touches[0].clientY - touch0.y); if (Math.max(dx, dy) < 24 || hinted && dx < dy) return;
  hinted = true; touch0 = null; $('hint').textContent = tr('twoF'); $('hint').classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.remove('on'), 1600);
}, { passive: true });
// Phones can drop the map's graphics while the page is in the background. Reload to bring it back, at the same place.
if (gl) { const revive = () => { if (!gl.isContextLost() || document.visibilityState !== 'visible') return; try { if (Date.now() - (+sessionStorage.getItem('rimjhim.revive') || 0) < 30000) return; sessionStorage.setItem('rimjhim.revive', Date.now()); if (active && !active.live) sessionStorage.setItem('rimjhim.resume', JSON.stringify(active)); location.reload(); } catch (e) { } }; glc.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(revive, 300); }); document.addEventListener('visibilitychange', revive); }
map.on('click', e => { if ($('opts').open) $('opts').open = false; else { touched = true; const c = e.latlng.wrap(); setPlace({ lat: c.lat, lon: c.lng }); } });

/* ---------- My places ---------- */
// People in India start in Mumbai instead of Los Angeles until they share their location or save a place.
const inIndia = z => /Kolkata|Calcutta/.test(z), fromIndia = inIndia(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
const LA = fromIndia ? { name: 'Mumbai, India', lat: 19.08, lon: 72.88, tz: 'Asia/Kolkata', us: false } : { name: 'Los Angeles, California', lat: 34.05, lon: -118.24, tz: 'America/Los_Angeles' }, STORE = 'rimjhim.places', MAX = 20, FEW = 4;
let saved = [{ ...LA }], live = null, geo = 'idle', touched = false, editing = false; const info = new Map();
try { const v = JSON.parse(localStorage.getItem(STORE)); if (Array.isArray(v)) saved = v.filter(p => p && typeof p.name === 'string' && isFinite(p.lat) && isFinite(p.lon)).slice(0, MAX); } catch (e) { }
const store = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); return true; } catch (e) { return false; } };
const same = (a, b) => a && b && !a.live === !b.live && Math.abs(a.lat - b.lat) < .02 && Math.abs(a.lon - b.lon) < .02, pkey = p => p.lat.toFixed(2) + p.lon.toFixed(2);
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L3 10.500l7.500 3L13.500 21z" fill="currentColor"/></svg>';
const pins = L.layerGroup().addTo(map);
const autoplay = () => { if (!calm && !playing) setPlay(true); };
function go(p) { touched = true; autoplay(); map.setView([p.lat, p.lon], Math.max(7, Math.min(9, map.getZoom()))); setPlace(p); if (innerWidth <= 900) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); }
function brief(p) { const o = info.get(pkey(p)); if (!o) return ''; const d = o.mins; return o.kind === 'dry' ? o.turn === undefined || o.turn && o.turn - Date.now() < 6 * HR ? tr('cDry') : o.turn === null ? tr('cNo2') : tr('cNoH', { n: Math.floor((o.turn - Date.now()) / HR) }) : o.kind === 'wet' ? tr('cWet') : d < 60 ? tr('cMin', { n: d }) : tr('cHr', { n: Math.round(d / 60) }); }
function card(p, label) {
  const c = el('div', 'card'), b = el('button', 'pick'), o = info.get(pkey(p)), n = el('span', 'nm'); if (p.live) n.innerHTML = PIN; n.append(label); b.append(n, el('b', '', o && o.temp != null && !editing ? fT(o.temp) : ''), el('small', o && o.kind !== 'dry' ? 'rain' : '', brief(p)));
  if (same(p, active)) b.setAttribute('aria-current', 'true'); b.onclick = () => { allOpen = false; go(p); }; c.append(b);
  if (editing && !p.live) { const x = el('button', 'del', '\u00d7'); x.setAttribute('aria-label', tr('remove', { c: label })); x.onclick = () => { saved = saved.filter(q => q !== p); store(); if (!saved.length) editing = false; title(); }; c.append(x); }
  return c;
}
let allOpen = false, shownPlace = '';
$('allP').onclick = () => { allOpen = !allOpen; drawPlaces(); };
function drawPlaces() {
  const k = $('cards'), sx = k.scrollLeft, sy = k.scrollTop; k.textContent = '';
  if (live) k.append(card(live, tr('myLoc')));
  else { const c = el('div', 'card'), b = el('button', 'pick ask'), n = el('span', 'nm'); n.innerHTML = PIN; n.append(tr('myLoc')); b.append(n, el('small', '', tr('geo_' + geo))); b.onclick = () => locate(true); c.append(b); k.append(c); }
  // The place being viewed gets a card of its own, which goes away unless it is saved.
  if (active && !active.live && active.name && !saved.some(q => same(q, active))) { const label = active.name.split(',')[0], c = card(active, label), x = el('button', 'add', '+'); c.classList.add('temp'); x.setAttribute('aria-label', tr('keep', { c: label })); x.title = tr('save'); x.onclick = () => $('save').click(); c.append(x); k.append(c); }
  saved.forEach(p => k.append(card(p, p.name.split(',')[0])));
  // With many places, a computer shows the first few and a phone a row to swipe. "All" opens the full list.
  const many = k.children.length > FEW, open = many && (allOpen || editing), now = k.querySelector('[aria-current]'), c = now && now.parentNode, b = $('allP'); k.classList.toggle('open', open); b.hidden = !many || editing; b.textContent = tr(open ? 'less' : 'all', { n: k.children.length }); b.setAttribute('aria-expanded', open);
  k.scrollLeft = sx; k.scrollTop = open ? sy : 0;
  if (c && !open && innerWidth > 900 && [...k.children].indexOf(c) >= FEW) k.insertBefore(c, k.children[1]); if (c && !open && innerWidth <= 900 && shownPlace !== pkey(active)) { shownPlace = pkey(active); k.scrollLeft = c.offsetLeft - k.offsetLeft - 60; }
  $('edit').hidden = !saved.length; $('edit').textContent = tr(editing ? 'done' : 'edit');
  const on = active && saved.some(p => same(p, { ...active, live: false })), s = $('save'); s.setAttribute('aria-pressed', !!on); s.title = s.lastChild.textContent = tr(on ? 'saved' : 'save'); s.hidden = !active;
  pins.clearLayers(); saved.filter(p => !same(p, { ...active, live: false })).forEach(p => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: 'spot', iconSize: [12, 12] }), alt: p.name, title: p.name }).on('click', () => go(p)).addTo(pins));
}
$('edit').onclick = () => { editing = !editing; drawPlaces(); };
$('save').onclick = () => {
  const now = { ...active, live: false }, had = saved.find(p => same(p, now)); $('hits').textContent = '';
  if (had) saved = saved.filter(p => p !== had); else if (saved.length >= MAX) { say(tr('max', { n: MAX })); return; } else saved.push({ name: (active.live ? active.near : active.name) || $('place').textContent, lat: active.lat, lon: active.lon, tz: TZ });
  if (!store()) say(tr('noStore')); drawPlaces(); loadPlaces();
};
async function loadPlaces() {
  const ps = [live, ...saved].filter(Boolean); if (!ps.length) return;
  const spots = `latitude=${ps.map(p => p.lat.toFixed(2))}&longitude=${ps.map(p => p.lon.toFixed(2))}`, extra = await getJSON(OM + spots + '&hourly=precipitation&past_hours=1&forecast_hours=49&models=' + BLEND_US).then(j => [j].flat()).catch(() => []);
  try { [await getJSON(OM + `latitude=${ps.map(p => p.lat.toFixed(2))}&longitude=${ps.map(p => p.lon.toFixed(2))}&current=temperature_2m&minutely_15=precipitation&forecast_minutely_15=26`)].flat().forEach((d, i) => { const h = extra[i] && extra[i].hourly, where = fitFor(ps[i].lat, ps[i].lon), b = h && blend(h, where, 25.4), o = outlook(b ? refine(d.minutely_15, h.time, b, where) : d.minutely_15); if (o) info.set(pkey(ps[i]), { kind: o.kind, mins: o.mins, temp: d.current.temperature_2m, turn: b ? nextChange(h.time, b.map(x => x && x.mm / 25.4), false) : undefined }); }); drawPlaces(); } catch (e) { }
}
const permission = async () => { try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { return 'prompt'; } };
// Location is rounded to about a kilometer before it is used or sent anywhere.
function locate(user) {
  if (!navigator.geolocation) { geo = 'none'; drawPlaces(); return Promise.resolve(); } geo = 'asking'; drawPlaces();
  return new Promise(res => navigator.geolocation.getCurrentPosition(p => {
    geo = 'granted'; live = { live: true, lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }; if (user || !touched) { const t = touched; go(live); touched = user || t; } else drawPlaces(); loadPlaces(); res();
  }, async e => { geo = e.code === 1 ? 'denied' : e.code === 3 && await permission() === 'prompt' ? 'idle' : 'error'; drawPlaces(); if (user && geo !== 'idle') say(tr(geo === 'denied' ? 'locBlocked' : 'locLost')); res(); }, { maximumAge: 10 * MIN, timeout: 60000 }));
}

/* ---------- Share a place ---------- */
// A shared live location is rounded to about 10 km and carries the city name, not the exact spot.
function shareData() {
  const near1 = active.live, name = (near1 ? active.near : active.name) || $('place').textContent, d = near1 ? 1 : 2, u = new URL(location.protocol === 'https:' ? location.origin + location.pathname : 'https://rohanbaba.github.io/rimjhim/'); u.searchParams.set('p', active.lat.toFixed(d) + ',' + active.lon.toFixed(d)); u.searchParams.set('n', name);
  const url = u.href.replace(/%2C/g, ','); return { url, text: `${name.split(',')[0]}: ${$('headline').textContent}. ${tr('shareTail')}` };
}
const menu = $('shareM'); function shut() { menu.hidden = true; $('share').setAttribute('aria-expanded', 'false'); }
$('share').onclick = () => { if (!menu.hidden) return shut(); const s = shareData(); $('sWA').href = 'https://wa.me/?text=' + encodeURIComponent(`${s.text}\n${s.url}`); $('sMore').hidden = !navigator.share; $('sCopy').querySelector('span').textContent = tr('copy'); menu.hidden = false; $('share').setAttribute('aria-expanded', 'true'); $('sWA').focus(); };
$('sWA').onclick = () => setTimeout(shut, 100);
$('sCopy').onclick = async () => { const s = shareData(), l = $('sCopy').querySelector('span'); try { await navigator.clipboard.writeText(s.url); l.textContent = tr('copied'); setTimeout(shut, 900); } catch (e) { prompt(tr('copy'), s.url); shut(); } };
$('sMore').onclick = () => { const s = shareData(); navigator.share({ title: 'Rimjhim', text: s.text, url: s.url }).catch(() => { }); shut(); };
document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#shareW')) shut(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { shut(); $('share').focus(); } });
function fromLink() {
  try { const k = sessionStorage.getItem('rimjhim.resume'); if (k) { sessionStorage.removeItem('rimjhim.resume'); return JSON.parse(k); } } catch (e) { }
  const q = new URLSearchParams(location.search), m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(q.get('p') || ''); if (!m || Math.abs(m[1]) > 85 || Math.abs(m[2]) > 180) return null;
  const n = (q.get('n') || '').replace(/[^\p{L}\p{M}\p{N} .,'()-]/gu, '').trim().slice(0, 60); return { lat: +m[1], lon: +m[2], ...(n && { name: n }) };
}

/* ---------- Rain sound: a soft wash plus single drops, both following the rain at your spot ---------- */
let soundOn = false, ac = null, wash = null, dropIn = 0;
function setSound(x, quiet) { soundOn = x; const b = $('sound'); b.setAttribute('aria-pressed', x); b.setAttribute('aria-label', tr(x ? 'soundOff' : 'soundOn')); b.title = tr(x ? 'soundOff' : 'soundOn'); if (quiet) return;
  if (x && !ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const n = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = n.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = .94 * p + .06 * w; d[i] = p * 1.6 + w * .16; } const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = n; s.loop = true; f.type = 'highpass'; f.frequency.value = 320; wash = ac.createGain(); wash.gain.value = 0; s.connect(f).connect(wash).connect(ac.destination); s.start(); }
  if (ac) x ? ac.resume() : ac.suspend(); }
const rateAt = t => { if (!near) return 0; const s = near.time, x = (t / 1000 - s[0]) / 900, i = cl(Math.floor(x), 0, s.length - 2), f = cl(x - i, 0, 1), v = near.precipitation; return ((v[i] || 0) * (1 - f) + (v[i + 1] || 0) * f) * 4; };
function sound(dt) {
  if (!soundOn || !wash) return; const r = rateAt(cur), k = r < .008 ? 0 : cl(Math.sqrt(r / .9), .12, 1); wash.gain.setTargetAtTime(k * .32, ac.currentTime, .35); if (!k) return;
  dropIn -= dt; if (dropIn > 0) return; dropIn = (.03 + Math.random() * .22) / (.5 + k * 2.2); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = 900 + Math.random() * 1900; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012 + Math.random() * .03, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .07); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .08);
}
$('sound').onclick = () => setSound(!soundOn);

/* ---------- Install ---------- */
let installAsk = null; const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installAsk = e; $('install').hidden = false; }); addEventListener('appinstalled', () => { $('install').hidden = true; installAsk = null; });
if (!installed && /iPhone|iPad/.test(navigator.userAgent)) $('iosTip').hidden = false;
$('install').onclick = async () => { if (!installAsk) return; installAsk.prompt(); await installAsk.userChoice; installAsk = null; $('install').hidden = true; };
if ('serviceWorker' in navigator && location.protocol === 'https:' && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => { });

/* ---------- Search ---------- */
const ST = Object.fromEntries('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'.split(',').map(x => [x.slice(0, 2).toLowerCase(), x.slice(3).toLowerCase()]));
let found = [], sel = -1, askId = 0, askT;
function say(t) { $('hits').textContent = t; found = []; sel = -1; $('q').setAttribute('aria-expanded', 'false'); }
function mark1(i) { sel = i; [...$('hits').children].forEach((o, k) => o.setAttribute('aria-selected', k === i)); if (i < 0) $('q').removeAttribute('aria-activedescendant'); else $('q').setAttribute('aria-activedescendant', 'hit' + i); }
function choose(p) { say(''); $('q').value = ''; $('q').blur(); ++askId; if (mode !== 'radar') { mode = 'radar'; press('[data-m]', document.querySelector('[data-m=radar]')); } go(p); region(); }
// Postal codes the main search doesn't know: full UK and Canadian codes, Japan, the Netherlands, Australia and Germany.
async function findPost(q) {
  const quick = u => fetch(u, { signal: AbortSignal.timeout(4000) }).then(x => x.ok ? x.json() : null).catch(() => null), up = q.toUpperCase().replace(/\s+/g, ''), zip = async (c, z, show) => { const j = await quick(`https://api.zippopotam.us/${c}/${z}`), v = j && j.places && j.places[0]; return v ? [{ name: `${v['place name'].split(/ \(| \//)[0]}, ${j.country}`, lat: +v.latitude, lon: +v.longitude, us: false, sub: show || z }] : []; };
  if (/^[A-Z]{1,2}\d[A-Z\d]?(\d[A-Z]{2})?$/.test(up)) { const all = /\d[A-Z]{2}$/.test(up) && up.length > 4, j = await quick(`https://api.postcodes.io/${all ? 'postcodes' : 'outcodes'}/${up}`), v = j && j.result; if (v && v.latitude) return [{ name: `${[v.admin_district].flat()[0] || up}, United Kingdom`, lat: v.latitude, lon: v.longitude, tz: 'Europe/London', us: false, sub: v.postcode || v.outcode }]; }
  if (/^[A-Z]\d[A-Z](\d[A-Z]\d)?$/.test(up)) return zip('ca', up.slice(0, 3)); if (/^\d{3}-?\d{4}$/.test(up)) return zip('jp', up.replace(/^(\d{3})-?/, '$1-')); if (/^\d{4}[A-Z]{2}$/.test(up)) return zip('nl', up.slice(0, 4)); if (/^\d{4}$/.test(up)) return zip('au', up); if (/^\d{5}$/.test(up)) return zip('de', up); return null;
}
const fromUS = /^(America|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
const pinFiles = {};
async function findPin(pin) {
  const a = pin[0], d = await (pinFiles[a] ||= getJSON(`pins/${a}.json`, 2).catch(e => { delete pinFiles[a]; throw e; })), v = d.p[pin]; if (!v) return [];
  return [{ name: v[2] === d.d[v[3]] ? `${v[2]}, ${pin}` : `${v[2]}, ${d.d[v[3]]}`, lat: v[0], lon: v[1], tz: 'Asia/Kolkata', us: false, sub: v[2] === d.d[v[3]] ? d.s[v[4]] : `${pin}, ${d.s[v[4]]}` }];
}
async function search() {
  const id = ++askId, [name, st = ''] = $('q').value.toLowerCase().split(',').map(x => x.trim()); if (name.length < 2) { say(''); return []; }
  try {
    const pin = name.replace(/\s/g, ''), local = /[\u0900-\u097f]/.test(name) || !st && /hi|mr/.test(lang) ? '&language=hi' : '';
    const post = /\d/.test(name) && !/^[1-9]\d{5}$/.test(pin) ? findPost(name).catch(() => null) : null;
    const want = ST[st] || st, r = /^[1-9]\d{5}$/.test(pin) ? [] : ((await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=20' + local + '&name=' + encodeURIComponent(name), 2)).results || []).filter(x => /^PPL/.test(x.feature_code || 'PPL') && (!want || (x.admin1 || '').toLowerCase().startsWith(want) || (x.country || '').toLowerCase().startsWith(want))).sort((a, b) => /^\d{5}$/.test(name) ? !fromUS ? 0 : (b.country_code === 'US') - (a.country_code === 'US') : fromIndia ? (b.country_code === 'IN') - (a.country_code === 'IN') : 0); if (id !== askId) return [];
    const list = /^[1-9]\d{5}$/.test(pin) ? await findPin(pin) : r.slice(0, 6).map(x => ({ name: `${x.name}, ${x.country_code === 'US' ? x.admin1 : x.country || x.admin1 || ''}`, lat: x.latitude, lon: x.longitude, tz: x.timezone, sub: x.country_code === 'US' ? x.admin2 && x.admin2 + (/county|parish|city/i.test(x.admin2) ? '' : ' County') : x.admin1 })); if (post) { const q = await post || []; /^\d{4,5}$/.test(name) ? list.splice(fromUS ? 1 : 0, 0, ...q) : list.unshift(...q); list.length = Math.min(list.length, 7); } if (id !== askId) return []; say(list.length ? '' : tr('noMatch')); found = list;
    list.forEach((p, i) => { const o = el('div', 'hit'); o.id = 'hit' + i; o.setAttribute('role', 'option'); o.append(el('b', '', p.name)); if (p.sub) o.append(el('span', '', p.sub)); o.onpointerdown = e => { e.preventDefault(); choose(p); }; o.onpointerenter = () => mark1(i); $('hits').append(o); });
    $('q').setAttribute('aria-expanded', !!list.length); if (list.length) mark1(0); return list;
  } catch (e) { if (id === askId) say(tr('searchDown')); return []; }
}
$('q').oninput = () => { clearTimeout(askT); askT = setTimeout(search, 220); };
$('q').onkeydown = e => { if (e.key === 'Escape') { ++askId; say(''); } else if (found.length && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); mark1((sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length); } };
$('q').onblur = () => setTimeout(() => { if (found.length) say(''); }, 150);
$('search').onsubmit = async e => { e.preventDefault(); clearTimeout(askT); if (!$('q').value.trim()) { say(tr('typeCity')); return; } const p = found[Math.max(0, sel)] || (await search())[0]; if (p) choose(p); };
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); setPlay(!playing); } });
addEventListener('resize', () => { sizeWind(); map.invalidateSize(); ticks(); });

// Start at the visitor's location when they have already allowed it, otherwise in Los Angeles while the browser asks.
async function start() {
  setTheme($('themeS').value); setTimeout(() => { if (!baseOK) $('offline').hidden = false; }, 7000); repaint(); drawPlaces(); if (fromIndia && !active) map.setView([LA.lat, LA.lon], 8); const linked = fromLink(); if (linked && !active) { touched = true; map.setView([linked.lat, linked.lon], 8); setPlace(linked); }
  const perm = await permission();
  if (perm === 'granted' && !linked) await Promise.race([locate(false), new Promise(r => setTimeout(r, 1500))]);
  if (!active) setPlace(saved.find(p => same(p, LA)) || { ...LA }); refresh(false); loadPlaces(); warnings();
  if (perm === 'prompt' && !linked) locate(false); else if (perm === 'denied') { geo = 'denied'; drawPlaces(); }
  // The browser's question can be answered late, or changed later from the address bar.
  try { const w = await navigator.permissions.query({ name: 'geolocation' }); w.onchange = () => { if (w.state === 'granted' && !live && geo !== 'asking') locate(false); else if (w.state === 'denied') { geo = 'denied'; live = null; drawPlaces(); } }; } catch (e) { }
}
$('loadR').onclick = () => { failed = false; runAsk = null; views.delete(viewKey()); refresh(false); };
$('retry').onclick = () => { $('offline').hidden = true; start(); };
sizeWind(); setPlay(playing); start(); if (!gl) { $('loading').classList.add('bad'); $('loadT').textContent = tr('noGL'); $('loadN').textContent = tr('noGL2'); $('stage').style.setProperty('--dk', '0px'); $('dock').hidden = $('legend').hidden = true; }
setInterval(() => { if (document.visibilityState === 'visible') { refresh(true); loadCity(); loadWind(true); loadPlaces(); setPlace(active, true); } }, 10 * MIN);

setInterval(() => { if (document.visibilityState === 'visible') { warnings(); loadAlerts(true); } }, 2 * MIN);

let prev = performance.now();
function loop(t) {
  const dt = Math.min(.25, Math.max(0, (t - prev) / 1000)); prev = t; const was = cur;
  if (playing && tracks.length) {
    if (hold > 0) { hold -= dt; if (hold < .35) fade = Math.max(0, hold / .35); if (hold <= 0) { cur = t0; fade = 0; } dirty = true; }
    else if (ready && !waiting()) { if (fade < 1) fade = Math.min(1, fade + dt * 3); cur += dt * speed * 15 * MIN; if (cur >= t1) { cur = t1; hold = 1.6; } }
  }
  if (cur !== was || dirty) { dirty = false; draw(); }
  if (V) hud(); if (!calm || playing) wind(dt); sound(dt); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
