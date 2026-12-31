/** One row per phrase: English|Tamil|Hindi|Spanish|French|German|Portuguese|Russian|Arabic|Chinese|Japanese|Indonesian|Korean.
 *  {n} and {x} are filled in by t(). A test checks every row has all columns and keeps its placeholders. */
export const LANG_ORDER = ['en', 'ta', 'hi', 'es', 'fr', 'de', 'pt', 'ru', 'ar', 'zh', 'ja', 'id', 'ko'] as const;
export const ROWS = `
Home|முகப்பு|होम|Inicio|Accueil|Start|Início|Главная|الرئيسية|首页|ホーム|Beranda|홈
Garage|கராஜ்|गैराज|Garaje|Garage|Garage|Garagem|Гараж|المرآب|车库|ガレージ|Garasi|차고
Worlds|உலகங்கள்|दुनियाएँ|Mundos|Mondes|Welten|Mundos|Миры|العوالم|世界|ワールド|Dunia|월드
Race|பந்தயம்|रेस|Carrera|Course|Rennen|Corrida|Гонка|سباق|竞速|レース|Balapan|레이스
Missions|பணிகள்|मिशन|Misiones|Missions|Missionen|Missões|Задания|المهام|任务|ミッション|Misi|미션
Ranks|தரவரிசை|रैंकिंग|Ranking|Classement|Rangliste|Ranking|Рейтинг|الترتيب|排行榜|ランキング|Peringkat|랭크
Account|கணக்கு|खाता|Cuenta|Compte|Konto|Conta|Аккаунт|الحساب|账号|アカウント|Akun|계정
Language|மொழி|भाषा|Idioma|Langue|Sprache|Idioma|Язык|اللغة|语言|言語|Bahasa|언어
Hi, {x}|வணக்கம், {x}|नमस्ते, {x}|Hola, {x}|Salut, {x}|Hallo, {x}|Olá, {x}|Привет, {x}|مرحبًا {x}|你好，{x}|やあ、{x}|Hai, {x}|안녕하세요, {x}
Ride|ஓட்டு|चलाओ|¡A rodar!|Rouler|Losfahren|Pilotar|Поехали|انطلق|出发|走る|Jalan|라이드
Play|விளையாடு|खेलें|Jugar|Jouer|Spielen|Jogar|Играть|العب|开始|プレイ|Main|플레이
Power up|சக்தியை கூட்டு|पावर बढ़ाओ|Más potencia|Plus de puissance|Mehr Power|Mais potência|Усилить|زد القوة|提升动力|パワーアップ|Tambah tenaga|파워 업
Needs {n} power|{n} சக்தி தேவை|{n} पावर चाहिए|Requiere potencia {n}|Puissance {n} requise|Braucht Power {n}|Requer potência {n}|Нужна мощность {n}|يلزم قوة {n}|需要动力 {n}|パワー{n}が必要|Butuh tenaga {n}|파워 {n} 필요
Need {n} more|இன்னும் {n} தேவை|{n} और चाहिए|Faltan {n}|Il manque {n}|Noch {n} nötig|Faltam {n}|Не хватает {n}|ينقصك {n}|还差 {n}|あと{n}必要|Kurang {n}|{n} 더 필요
Unlock for {n}|{n}-க்கு திற|{n} में खोलें|Desbloquear por {n}|Débloquer pour {n}|Für {n} freischalten|Desbloquear por {n}|Открыть за {n}|افتح مقابل {n}|花费 {n} 解锁|{n}で解放|Buka seharga {n}|{n}에 잠금 해제
Buy for {n}|{n}-க்கு வாங்கு|{n} में खरीदें|Comprar por {n}|Acheter pour {n}|Für {n} kaufen|Comprar por {n}|Купить за {n}|اشترِ مقابل {n}|花费 {n} 购买|{n}で購入|Beli seharga {n}|{n}에 구매
{x} unlocked!|{x} திறக்கப்பட்டது!|{x} खुल गया!|¡{x} desbloqueado!|{x} débloqué !|{x} freigeschaltet!|{x} desbloqueado!|{x}: открыто!|تم فتح {x}!|{x} 已解锁！|{x} 解放！|{x} terbuka!|{x} 잠금 해제!
{x} is yours!|{x} உங்களுடையது!|{x} आपका हुआ!|¡{x} es tuyo!|{x} est à vous !|{x} gehört dir!|{x} é seu!|{x} теперь ваш!|{x} أصبح لك!|{x} 归你了！|{x} を手に入れた！|{x} jadi milikmu!|{x} 획득!
Driving|ஓட்டுகிறீர்கள்|चला रहे हैं|En uso|Au volant|Im Einsatz|Em uso|За рулём|قيد القيادة|使用中|使用中|Dipakai|주행 중
Upgrades|மேம்பாடுகள்|अपग्रेड|Mejoras|Améliorations|Upgrades|Melhorias|Улучшения|الترقيات|升级|強化|Peningkatan|업그레이드
Customise|அலங்கரி|सजाएँ|Personalizar|Personnaliser|Anpassen|Personalizar|Внешний вид|تخصيص|个性化|カスタム|Kustomisasi|커스텀
MAX|உச்சம்|अधिकतम|MÁX|MAX|MAX|MÁX|МАКС|الأقصى|满级|最大|MAKS|최대
Equipped|அணிந்தது|लगा हुआ|Equipado|Équipé|Aktiv|Equipado|Надето|مستخدم|已装备|装備中|Terpasang|장착됨
Owned|உள்ளது|आपके पास|En propiedad|Possédé|Besitzt du|Seu|Есть|مملوك|已拥有|所持|Dimiliki|소유함
Speed|வேகம்|गति|Velocidad|Vitesse|Tempo|Velocidade|Скорость|السرعة|速度|スピード|Kecepatan|속도
Power|சக்தி|पावर|Potencia|Puissance|Power|Potência|Мощность|القوة|动力|パワー|Tenaga|파워
Grip|பிடிப்பு|पकड़|Agarre|Adhérence|Grip|Aderência|Сцепление|التماسك|抓地力|グリップ|Cengkeraman|접지력
Strength|உறுதி|मज़बूती|Resistencia|Solidité|Stabilität|Resistência|Прочность|المتانة|强度|耐久|Kekuatan|강도
Air|வான்|हवा|Aire|Air|Luft|Ar|Полёт|الهواء|滞空|空中|Udara|공중
Engine|எஞ்சின்|इंजन|Motor|Moteur|Motor|Motor|Двигатель|المحرك|引擎|エンジン|Mesin|엔진
Suspension|சஸ்பென்ஷன்|सस्पेंशन|Suspensión|Suspension|Federung|Suspensão|Подвеска|التعليق|悬挂|サスペンション|Suspensi|서스펜션
Tyres|டயர்கள்|टायर|Neumáticos|Pneus|Reifen|Pneus|Шины|الإطارات|轮胎|タイヤ|Ban|타이어
Reinforcement|வலுவூட்டல்|मज़बूती कवच|Refuerzo|Renfort|Verstärkung|Reforço|Усиление|التدعيم|加固|補強|Penguatan|강화
Turbo|டர்போ|टर्बो|Turbo|Turbo|Turbo|Turbo|Турбо|تيربو|涡轮|ターボ|Turbo|터보
4WD|4WD|4WD|4x4|4x4|Allrad|4x4|Полный привод|دفع رباعي|四驱|4WD|4WD|4륜구동
Stability|நிலைத்தன்மை|संतुलन|Estabilidad|Stabilité|Balance|Estabilidade|Баланс|الثبات|稳定性|安定性|Stabilitas|안정성
Axle|அச்சு|एक्सल|Eje|Essieu|Achse|Eixo|Ось|المحور|车轴|車軸|As roda|차축
Paint|நிறம்|पेंट|Pintura|Peinture|Lack|Pintura|Краска|الطلاء|喷漆|塗装|Cat|도색
Skin|தோற்றம்|स्किन|Diseño|Motif|Muster|Visual|Узор|المظهر|涂装|スキン|Motif|스킨
Sticker|ஸ்டிக்கர்|स्टिकर|Pegatina|Autocollant|Sticker|Adesivo|Наклейка|ملصق|贴纸|ステッカー|Stiker|스티커
Rims|ரிம்கள்|रिम|Llantas|Jantes|Felgen|Aros|Диски|الجنوط|轮毂|ホイール|Velg|림
Helmet|ஹெல்மெட்|हेलमेट|Casco|Casque|Helm|Capacete|Шлем|الخوذة|头盔|ヘルメット|Helm|헬멧
Jacket|ஜாக்கெட்|जैकेट|Chaqueta|Veste|Jacke|Jaqueta|Куртка|السترة|夹克|ジャケット|Jaket|재킷
Level {n}|நிலை {n}|स्तर {n}|Nivel {n}|Niveau {n}|Level {n}|Nível {n}|Уровень {n}|المستوى {n}|等级 {n}|レベル{n}|Level {n}|레벨 {n}
Daily reward|தினசரி பரிசு|रोज़ का इनाम|Premio diario|Récompense du jour|Tagesbonus|Prêmio diário|Ежедневная награда|مكافأة يومية|每日奖励|デイリー報酬|Hadiah harian|일일 보상
Day {n}|நாள் {n}|दिन {n}|Día {n}|Jour {n}|Tag {n}|Dia {n}|День {n}|اليوم {n}|第{n}天|{n}日目|Hari {n}|{n}일차
Claim|பெறு|ले लो|Cobrar|Prendre|Abholen|Pegar|Забрать|استلم|领取|受け取る|Ambil|받기
Today’s missions|இன்றைய பணிகள்|आज के मिशन|Misiones de hoy|Missions du jour|Heutige Missionen|Missões de hoje|Задания на сегодня|مهام اليوم|今日任务|今日のミッション|Misi hari ini|오늘의 미션
Goals|இலக்குகள்|लक्ष्य|Metas|Objectifs|Ziele|Metas|Цели|الأهداف|目标|目標|Target|목표
All done bonus|அனைத்தும் முடித்த போனஸ்|सब पूरा बोनस|Bono por completar todo|Bonus tout terminé|Alles-geschafft-Bonus|Bônus por concluir tudo|Бонус за все задания|مكافأة إكمال الكل|全部完成奖励|全達成ボーナス|Bonus semua selesai|모두 완료 보너스
Drive {n} m in one run|ஒரே ஓட்டத்தில் {n} மீ|एक रन में {n} मी|Recorre {n} m en una carrera|{n} m en une course|{n} m in einer Fahrt|{n} m em uma corrida|{n} м за заезд|{n} م في جولة واحدة|单次行驶 {n} 米|1回で{n}m走る|{n} m sekali jalan|한 번에 {n} m 주행
Collect {n} coins|{n} நாணயம் சேகரி|{n} सिक्के जमा करो|Recoge {n} monedas|Ramassez {n} pièces|Sammle {n} Münzen|Colete {n} moedas|Собрать {n} монет|اجمع {n} عملة|收集 {n} 金币|コイン{n}枚集める|Kumpulkan {n} koin|코인 {n}개 모으기
Collect {n} gems|{n} ரத்தினம் சேகரி|{n} रत्न जमा करो|Recoge {n} gemas|Ramassez {n} gemmes|Sammle {n} Juwelen|Colete {n} gemas|Собрать {n} кристаллов|اجمع {n} جوهرة|收集 {n} 宝石|ジェム{n}個集める|Kumpulkan {n} permata|보석 {n}개 모으기
{n} coins in one run|ஒரே ஓட்டத்தில் {n} நாணயம்|एक रन में {n} सिक्के|{n} monedas en una carrera|{n} pièces en une course|{n} Münzen in einer Fahrt|{n} moedas em uma corrida|{n} монет за заезд|{n} عملة في جولة|单次获得 {n} 金币|1回でコイン{n}枚|{n} koin sekali jalan|한 번에 코인 {n}개
Do {n} flips|{n} குட்டிக்கரணம்|{n} पलटियाँ|Haz {n} volteretas|Faites {n} saltos|{n} Saltos machen|Dê {n} mortais|Сделать {n} сальто|قم بـ {n} شقلبات|完成 {n} 次空翻|宙返り{n}回|Lakukan {n} salto|공중제비 {n}회
{n} flips in one run|ஒரே ஓட்டத்தில் {n} குட்டிக்கரணம்|एक रन में {n} पलटियाँ|{n} volteretas en una carrera|{n} saltos en une course|{n} Saltos in einer Fahrt|{n} mortais em uma corrida|{n} сальто за заезд|{n} شقلبات في جولة|单次完成 {n} 次空翻|1回で宙返り{n}回|{n} salto sekali jalan|한 번에 공중제비 {n}회
Finish {n} runs|{n} ஓட்டங்கள் முடி|{n} रन पूरे करो|Completa {n} carreras|Terminez {n} courses|Beende {n} Fahrten|Complete {n} corridas|Завершить {n} заездов|أكمل {n} جولات|完成 {n} 次行驶|{n}回走る|Selesaikan {n} kali jalan|주행 {n}회 완료
{n} s in the air|வானில் {n} வினாடி|हवा में {n} सेकंड|{n} s en el aire|{n} s en l’air|{n} s in der Luft|{n} s no ar|{n} с в воздухе|{n} ث في الهواء|滞空 {n} 秒|空中{n}秒|{n} dtk di udara|공중에서 {n}초
Reach {n} m in {x}|{x}: {n} மீ அடை|{x} में {n} मी पहुँचो|Llega a {n} m en {x}|{n} m dans {x}|{n} m in {x} erreichen|Chegue a {n} m em {x}|{x}: проехать {n} м|اقطع {n} م في {x}|在{x}行驶 {n} 米|{x}で{n}m|Capai {n} m di {x}|{x}에서 {n} m 도달
Drive {n} m with {x}|{x}-இல் {n} மீ ஓட்டு|{x} से {n} मी चलो|{n} m con {x}|{n} m avec {x}|{n} m mit {x} fahren|{n} m com {x}|{n} м на {x}|اقطع {n} م بـ {x}|用 {x} 行驶 {n} 米|{x}で{n}m走る|{n} m dengan {x}|{x}(으)로 {n} m 주행
Unlock {n} worlds|{n} உலகங்களை திற|{n} दुनियाएँ खोलो|Desbloquea {n} mundos|Débloquez {n} mondes|{n} Welten freischalten|Desbloqueie {n} mundos|Открыть {n} миров|افتح {n} عوالم|解锁 {n} 个世界|ワールド{n}個解放|Buka {n} dunia|월드 {n}개 잠금 해제
Own {n} vehicles|{n} வாகனங்களை வாங்கு|{n} गाड़ियाँ रखो|Consigue {n} vehículos|Possédez {n} véhicules|{n} Fahrzeuge besitzen|Tenha {n} veículos|Иметь {n} машин|امتلك {n} مركبات|拥有 {n} 辆车|車を{n}台所持|Miliki {n} kendaraan|차량 {n}대 보유
Upgrade a part to level {n}|ஒரு பாகத்தை நிலை {n}-க்கு உயர்த்து|एक पुर्ज़ा स्तर {n} तक|Mejora una pieza al nivel {n}|Une pièce au niveau {n}|Ein Teil auf Level {n}|Uma peça no nível {n}|Деталь до уровня {n}|رقِّ قطعة إلى المستوى {n}|将一个部件升到 {n} 级|パーツをLv{n}に|Naikkan satu komponen ke level {n}|부품을 레벨 {n}까지 강화
Buy {n} upgrades|{n} மேம்பாடுகளை வாங்கு|{n} अपग्रेड खरीदो|Compra {n} mejoras|Achetez {n} améliorations|{n} Upgrades kaufen|Compre {n} melhorias|Купить {n} улучшений|اشترِ {n} ترقية|购买 {n} 次升级|{n}回強化する|Beli {n} peningkatan|업그레이드 {n}회 구매
Drive {n} km in total|மொத்தம் {n} கிமீ ஓட்டு|कुल {n} किमी चलो|Recorre {n} km en total|{n} km au total|Insgesamt {n} km fahren|{n} km no total|Всего проехать {n} км|اقطع {n} كم إجمالًا|累计行驶 {n} 公里|累計{n}km走る|Total {n} km|총 {n} km 주행
Reach {n} power|{n} சக்தியை அடை|{n} पावर तक पहुँचो|Alcanza potencia {n}|Atteignez la puissance {n}|Power {n} erreichen|Alcance potência {n}|Достичь мощности {n}|اوصل إلى قوة {n}|动力达到 {n}|パワー{n}に到達|Capai tenaga {n}|파워 {n} 달성
Win {n} races|{n} பந்தயங்களில் வெல்|{n} रेस जीतो|Gana {n} carreras|Gagnez {n} courses|{n} Rennen gewinnen|Vença {n} corridas|Выиграть {n} гонок|افز بـ {n} سباقات|赢得 {n} 场比赛|{n}勝する|Menangkan {n} balapan|레이스 {n}회 승리
Finish {n} missions|{n} பணிகளை முடி|{n} मिशन पूरे करो|Completa {n} misiones|Terminez {n} missions|{n} Missionen schaffen|Complete {n} missões|Выполнить {n} заданий|أكمل {n} مهمة|完成 {n} 个任务|ミッション{n}個達成|Selesaikan {n} misi|미션 {n}개 완료
Play {n} days in a row|தொடர்ந்து {n} நாட்கள் விளையாடு|लगातार {n} दिन खेलो|Juega {n} días seguidos|Jouez {n} jours de suite|{n} Tage in Folge spielen|Jogue {n} dias seguidos|Играть {n} дней подряд|العب {n} أيام متتالية|连续玩 {n} 天|{n}日連続プレイ|Main {n} hari berturut-turut|{n}일 연속 플레이
Today|இன்று|आज|Hoy|Aujourd’hui|Heute|Hoje|Сегодня|اليوم|今天|今日|Hari ini|오늘
This week|இந்த வாரம்|इस हफ़्ते|Esta semana|Cette semaine|Diese Woche|Esta semana|Эта неделя|هذا الأسبوع|本周|今週|Minggu ini|이번 주
All time|எல்லா நேரமும்|अब तक|Histórico|Depuis toujours|Gesamt|Histórico|За всё время|كل الأوقات|历史|全期間|Sepanjang masa|역대
Go|செல்|चलो|Ir|Go|Los|Ir|Старт|ابدأ|出发|スタート|Mulai|출발
Draw a track|தடத்தை வரை|ट्रैक बनाओ|Dibuja una pista|Dessinez une piste|Strecke zeichnen|Desenhe uma pista|Нарисовать трассу|ارسم مسارًا|绘制赛道|コースを描く|Gambar lintasan|트랙 그리기
Create|உருவாக்கு|बनाओ|Crear|Créer|Erstellen|Criar|Создать|إنشاء|创建|作成|Buat|생성
Edit|திருத்து|बदलो|Editar|Modifier|Bearbeiten|Editar|Изменить|تعديل|编辑|編集|Edit|편집
Daily challenge|தினசரி சவால்|रोज़ की चुनौती|Reto diario|Défi du jour|Tägliche Challenge|Desafio diário|Испытание дня|التحدي اليومي|每日挑战|デイリーチャレンジ|Tantangan harian|일일 챌린지
Weekly event|வார நிகழ்வு|साप्ताहिक इवेंट|Evento semanal|Événement de la semaine|Wochen-Event|Evento semanal|Событие недели|حدث الأسبوع|每周活动|週間イベント|Acara mingguan|주간 이벤트
Race rating|பந்தய மதிப்பீடு|रेस रेटिंग|Puntuación de carrera|Cote de course|Rennwertung|Pontuação de corrida|Рейтинг гонщика|تقييم السباقات|竞速积分|レースレート|Rating balapan|레이스 레이팅
You|நீங்கள்|आप|Tú|Vous|Du|Você|Вы|أنت|你|あなた|Kamu|나
You’re offline|இணைப்பு இல்லை|आप ऑफ़लाइन हैं|Sin conexión|Hors ligne|Du bist offline|Você está offline|Нет сети|أنت غير متصل|当前离线|オフラインです|Kamu offline|오프라인 상태입니다
Try again|மீண்டும் முயல்|फिर कोशिश करो|Reintentar|Réessayer|Nochmal versuchen|Tentar de novo|Повторить|أعد المحاولة|重试|再試行|Coba lagi|다시 시도
No runs yet. Be the first!|இன்னும் யாரும் இல்லை. முதலில் நீங்கள்!|अभी कोई नहीं। पहले बनो!|Aún nadie. ¡Sé el primero!|Personne encore. Soyez le premier !|Noch niemand. Sei der Erste!|Ninguém ainda. Seja o primeiro!|Пока никого. Будьте первым!|لا أحد بعد. كن الأول!|还没有记录，来抢第一！|まだ記録なし。一番乗りを！|Belum ada. Jadilah yang pertama!|아직 기록이 없어요. 첫 주인공이 되세요!
Loading…|ஏற்றுகிறது…|लोड हो रहा है…|Cargando…|Chargement…|Lädt…|Carregando…|Загрузка…|جارٍ التحميل…|加载中…|読み込み中…|Memuat…|불러오는 중...
BEST|சிறந்தது|सर्वश्रेष्ठ|MEJOR|RECORD|REKORD|RECORDE|РЕКОРД|الأفضل|最佳|ベスト|TERBAIK|최고 기록
metres|மீட்டர்|मीटर|metros|mètres|Meter|metros|метров|متر|米|メートル|meter|미터
HEAT|வெப்பம்|गर्मी|CALOR|CHALEUR|HITZE|CALOR|НАГРЕВ|حرارة|温度|熱|PANAS|열
BRAKE|பிரேக்|ब्रेक|FRENO|FREIN|BREMSE|FREIO|ТОРМОЗ|فرامل|刹车|ブレーキ|REM|브레이크
GAS|கேஸ்|गैस|GAS|GAZ|GAS|GÁS|ГАЗ|وقود|油门|アクセル|GAS|가속
SLOW DOWN|மெதுவாக|धीमे चलो|¡FRENA!|RALENTIS|LANGSAM|DEVAGAR|ТИШЕ|أبطئ|减速|減速！|PELAN|속도 줄이기
Paused|நிறுத்தம்|रुका हुआ|En pausa|Pause|Pause|Pausado|Пауза|متوقف|已暂停|一時停止|Jeda|일시정지됨
Resume|தொடர்|जारी रखो|Continuar|Reprendre|Weiter|Continuar|Продолжить|متابعة|继续|再開|Lanjut|재개
Restart|மீண்டும் தொடங்கு|फिर शुरू|Reiniciar|Recommencer|Neustart|Reiniciar|Заново|إعادة البدء|重新开始|やり直す|Ulang|다시 시작
Settings|அமைப்புகள்|सेटिंग्स|Ajustes|Réglages|Einstellungen|Ajustes|Настройки|الإعدادات|设置|設定|Pengaturan|설정
Quit to menu|மெனுவுக்கு|मेन्यू पर जाओ|Salir al menú|Quitter|Zum Menü|Sair para o menu|В меню|إلى القائمة|返回菜单|メニューへ|Ke menu|메뉴로 나가기
Music|இசை|संगीत|Música|Musique|Musik|Música|Музыка|الموسيقى|音乐|音楽|Musik|음악
Effects|ஒலிகள்|आवाज़ें|Efectos|Effets|Effekte|Efeitos|Звуки|المؤثرات|音效|効果音|Efek|효과
Graphics|காட்சி தரம்|ग्राफ़िक्स|Gráficos|Graphismes|Grafik|Gráficos|Графика|الرسوم|画质|画質|Grafis|그래픽
Low|குறைவு|कम|Bajo|Bas|Niedrig|Baixo|Низко|منخفض|低|低|Rendah|낮음
Medium|நடுத்தரம்|मध्यम|Medio|Moyen|Mittel|Médio|Средне|متوسط|中|中|Sedang|중급
High|உயர்வு|ज़्यादा|Alto|Élevé|Hoch|Alto|Высоко|عالٍ|高|高|Tinggi|높음
Done|முடிந்தது|हो गया|Listo|Terminé|Fertig|Pronto|Готово|تم|完成|完了|Selesai|완료
Engine blown|எஞ்சின் வெடித்தது|इंजन फट गया|Motor reventado|Moteur explosé|Motor geplatzt|Motor estourou|Двигатель взорван|انفجر المحرك|引擎爆缸|エンジン爆発|Mesin meledak|엔진 파손
Axle snapped|அச்சு முறிந்தது|एक्सल टूट गया|Eje roto|Essieu cassé|Achse gebrochen|Eixo quebrou|Ось сломана|انكسر المحور|车轴断裂|車軸が折れた|As roda patah|차축 부러짐
Tyre burst|டயர் வெடித்தது|टायर फट गया|Reventón|Pneu éclaté|Reifen geplatzt|Pneu furou|Шина лопнула|انفجر الإطار|爆胎|タイヤ破裂|Ban pecah|타이어 펑크
Crash|விபத்து|टक्कर|Choque|Accident|Unfall|Batida|Авария|تحطم|撞毁|クラッシュ|Kecelakaan|충돌
Finished!|முடித்தீர்கள்!|पूरा हुआ!|¡Meta!|Arrivée !|Im Ziel!|Chegada!|Финиш!|وصلت!|到达终点！|ゴール！|Selesai!|완주!
NEW RECORD!|புதிய சாதனை!|नया रिकॉर्ड!|¡NUEVO RÉCORD!|NOUVEAU RECORD !|NEUER REKORD!|NOVO RECORDE!|НОВЫЙ РЕКОРД!|رقم قياسي جديد!|新纪录！|新記録！|REKOR BARU!|신기록 달성!
Retry|மீண்டும்|फिर से|Reintentar|Rejouer|Nochmal|De novo|Ещё раз|مجددًا|再来一次|もう一度|Lagi|다시 시도
Share|பகிர்|शेयर|Compartir|Partager|Teilen|Enviar|Поделиться|مشاركة|分享|シェア|Bagikan|공유
Edit track|தடத்தை திருத்து|ट्रैक बदलो|Editar pista|Modifier la piste|Strecke bearbeiten|Editar pista|Изменить трассу|تعديل المسار|编辑赛道|コース編集|Edit lintasan|트랙 편집
Saved|சேமிக்கப்பட்டது|सेव हो गया|Guardado|Enregistré|Gespeichert|Salvo|Сохранено|تم الحفظ|已保存|保存済み|Tersimpan|저장됨
Not saved|சேமிக்கவில்லை|सेव नहीं हुआ|No guardado|Non enregistré|Nicht gespeichert|Não salvo|Не сохранено|لم يُحفظ|未保存|未保存|Tidak tersimpan|저장 안 됨
Mission done|பணி முடிந்தது|मिशन पूरा|Misión cumplida|Mission accomplie|Mission geschafft|Missão cumprida|Задание выполнено|اكتملت المهمة|任务完成|ミッション達成|Misi selesai|미션 완료
Front flip!|முன் குட்டிக்கரணம்!|आगे पलटी!|¡Mortal frontal!|Salto avant !|Vorwärtssalto!|Mortal para frente!|Сальто вперёд!|شقلبة أمامية!|前空翻！|前宙返り！|Salto depan!|앞공중제비!
Back flip!|பின் குட்டிக்கரணம்!|पीछे पलटी!|¡Mortal atrás!|Salto arrière !|Rückwärtssalto!|Mortal para trás!|Сальто назад!|شقلبة خلفية!|后空翻！|後ろ宙返り！|Salto belakang!|뒤공중제비!
Air time {n}s|வானில் {n}வி|हवा में {n}से|{n} s en el aire|{n} s en l’air|{n} s Luftzeit|{n} s no ar|В воздухе {n} с|{n} ث في الهواء|滞空 {n} 秒|滞空{n}秒|{n} dtk di udara|체공 {n}초
Live race|நேரடி பந்தயம்|लाइव रेस|Carrera en vivo|Course en direct|Live-Rennen|Corrida ao vivo|Живая гонка|سباق مباشر|实时比赛|ライブレース|Balapan langsung|실시간 레이스
Quick match|உடனடி போட்டி|झटपट मैच|Partida rápida|Partie rapide|Schnelles Spiel|Partida rápida|Быстрая игра|مباراة سريعة|快速匹配|クイックマッチ|Main cepat|빠른 매칭
Create room|அறை உருவாக்கு|रूम बनाओ|Crear sala|Créer un salon|Raum erstellen|Criar sala|Создать комнату|أنشئ غرفة|创建房间|ルーム作成|Buat ruang|방 만들기
Join|சேர்|जुड़ो|Unirse|Rejoindre|Beitreten|Entrar|Войти|انضم|加入|参加|Gabung|참가
Room code|அறை குறியீடு|रूम कोड|Código de sala|Code du salon|Raumcode|Código da sala|Код комнаты|رمز الغرفة|房间码|ルームコード|Kode ruang|방 코드
Waiting for players…|வீரர்களுக்காக காத்திருக்கிறது…|खिलाड़ियों का इंतज़ार…|Esperando jugadores…|En attente de joueurs…|Warte auf Spieler…|Esperando jogadores…|Ждём игроков…|بانتظار اللاعبين…|等待玩家…|プレイヤー待ち…|Menunggu pemain…|플레이어 기다리는 중…
Finding a rival…|போட்டியாளரை தேடுகிறது…|प्रतिद्वंद्वी ढूँढ रहे हैं…|Buscando rival…|Recherche d’un rival…|Suche Gegner…|Procurando rival…|Ищем соперника…|البحث عن منافس…|正在寻找对手…|対戦相手を探しています…|Mencari lawan…|상대 찾는 중…
Nobody is online right now|இப்போது யாரும் இல்லை|अभी कोई ऑनलाइन नहीं|No hay nadie en línea|Personne en ligne|Gerade niemand online|Ninguém online agora|Сейчас никого нет в сети|لا أحد متصل الآن|现在没有人在线|今は誰もいません|Tidak ada yang online|지금 접속한 사람이 없어요
Room not found|அறை கிடைக்கவில்லை|रूम नहीं मिला|Sala no encontrada|Salon introuvable|Raum nicht gefunden|Sala não encontrada|Комната не найдена|الغرفة غير موجودة|未找到房间|ルームが見つかりません|Ruang tidak ditemukan|방을 찾을 수 없어요
Room is full|அறை நிரம்பியது|रूम भरा है|Sala llena|Salon complet|Raum ist voll|Sala cheia|Комната заполнена|الغرفة ممتلئة|房间已满|ルームは満員です|Ruang penuh|방이 가득 찼어요
Start race|பந்தயத்தை தொடங்கு|रेस शुरू करो|Empezar carrera|Lancer la course|Rennen starten|Começar corrida|Начать гонку|ابدأ السباق|开始比赛|レース開始|Mulai balapan|레이스 시작
Leave|வெளியேறு|छोड़ो|Salir|Quitter|Verlassen|Sair|Выйти|غادر|离开|退出|Keluar|나가기
Cancel|ரத்து|रद्द|Cancelar|Annuler|Abbrechen|Cancelar|Отмена|إلغاء|取消|キャンセル|Batal|취소
Race a ghost|நிழலுடன் பந்தயம்|भूत से रेस|Corre contra un fantasma|Affrontez un fantôme|Gegen einen Geist|Corra contra um fantasma|Гонка с призраком|سابق شبحًا|与幽灵赛车|ゴーストと対戦|Lawan hantu|고스트 레이스
Find a rival|போட்டியாளரை தேடு|प्रतिद्वंद्वी ढूँढो|Buscar rival|Trouver un rival|Gegner suchen|Achar rival|Найти соперника|ابحث عن منافس|寻找对手|相手を探す|Cari lawan|라이벌 찾기
Team|அணி|टीम|Equipo|Équipe|Team|Equipe|Команда|الفريق|车队|チーム|Tim|팀
Rating|மதிப்பீடு|रेटिंग|Puntuación|Cote|Wertung|Pontuação|Рейтинг|التقييم|积分|レート|Rating|평점
Won|வெற்றி|जीत|Ganadas|Victoires|Siege|Vitórias|Побед|فوز|胜场|勝利|Menang|승리
New name|புதிய பெயர்|नया नाम|Nuevo nombre|Nouveau nom|Neuer Name|Novo nome|Новое имя|اسم جديد|换个名字|新しい名前|Nama baru|새 이름
You win!|வென்றீர்கள்!|आप जीते!|¡Ganaste!|Vous gagnez !|Gewonnen!|Você venceu!|Вы победили!|لقد فزت!|你赢了！|勝利！|Kamu menang!|승리했습니다!
{x} wins|{x} வென்றார்|{x} जीता|Gana {x}|{x} gagne|{x} gewinnt|{x} venceu|Победил {x}|فاز {x}|{x} 获胜|{x} の勝ち|{x} menang|{x} 승리
Rematch|மறுபோட்டி|फिर मुकाबला|Revancha|Revanche|Revanche|Revanche|Реванш|إعادة المباراة|再战一局|再戦|Tanding ulang|재경기
New rival|புதிய போட்டியாளர்|नया प्रतिद्वंद्वी|Otro rival|Nouveau rival|Neuer Gegner|Novo rival|Новый соперник|منافس جديد|新对手|新しい相手|Lawan baru|새로운 라이벌
Menu|மெனு|मेन्यू|Menú|Menu|Menü|Menu|Меню|القائمة|菜单|メニュー|Menu|메뉴
Get ready|தயாராகு|तैयार हो जाओ|Prepárate|Préparez-vous|Mach dich bereit|Prepare-se|Приготовьтесь|استعد|准备|用意|Bersiap|준비
Rival left|போட்டியாளர் வெளியேறினார்|प्रतिद्वंद्वी चला गया|El rival se fue|Le rival est parti|Gegner ist weg|O rival saiu|Соперник вышел|غادر المنافس|对手已离开|相手が退出しました|Lawan keluar|상대가 나갔어요
Green Hills|பச்சை மலைகள்|हरी पहाड़ियाँ|Colinas Verdes|Collines Vertes|Grüne Hügel|Colinas Verdes|Зелёные холмы|التلال الخضراء|翠绿山丘|グリーンヒルズ|Bukit Hijau|그린 힐즈
Palm Beach|பனை கடற்கரை|पाम बीच|Playa Palmera|Plage des Palmiers|Palmenstrand|Praia das Palmeiras|Пальмовый пляж|شاطئ النخيل|棕榈海滩|パームビーチ|Pantai Palem|야자수 해변
Desert Dunes|பாலைவன மணல்மேடு|रेगिस्तानी टीले|Dunas del Desierto|Dunes du Désert|Wüstendünen|Dunas do Deserto|Песчаные дюны|كثبان الصحراء|沙漠沙丘|砂漠の砂丘|Gurun Pasir|사막 모래언덕
Snow Mountains|பனி மலைகள்|बर्फ़ीले पहाड़|Montañas Nevadas|Montagnes Enneigées|Schneeberge|Montanhas Nevadas|Снежные горы|جبال الثلج|雪山|雪山|Gunung Salju|눈 덮인 산
Monkey Jungle|குரங்கு காடு|बंदर जंगल|Jungla del Mono|Jungle des Singes|Affendschungel|Selva dos Macacos|Обезьяньи джунгли|غابة القرود|猴子丛林|モンキージャングル|Rimba Monyet|원숭이 정글
Moon Mission|நிலவு பயணம்|चाँद मिशन|Misión Lunar|Mission Lunaire|Mondmission|Missão Lunar|Лунная миссия|مهمة القمر|月球任务|月面ミッション|Misi Bulan|달 탐사 임무
Red Canyon|சிவப்பு பள்ளத்தாக்கு|लाल घाटी|Cañón Rojo|Canyon Rouge|Roter Canyon|Cânion Vermelho|Красный каньон|الوادي الأحمر|红色峡谷|レッドキャニオン|Ngarai Merah|붉은 협곡
Haunted Woods|பேய் காடு|भूतिया जंगल|Bosque Encantado|Bois Hantés|Spukwald|Bosque Assombrado|Проклятый лес|الغابة المسكونة|幽灵森林|呪いの森|Hutan Hantu|유령의 숲
Monsoon Ghats|மழைக்கால மலைப்பாதை|मानसून घाट|Montes del Monzón|Cols de la Mousson|Monsun-Pässe|Serras das Monções|Муссонные перевалы|ممرات المطر|季风山道|モンスーン峠|Pegunungan Monsun|몬순 산길
Fire Mountain|எரிமலை|आग का पहाड़|Montaña de Fuego|Montagne de Feu|Feuerberg|Montanha de Fogo|Огненная гора|جبل النار|火焰山|火の山|Gunung Api|불의 산
Mars Base|செவ்வாய் தளம்|मंगल बेस|Base Marte|Base Martienne|Marsbasis|Base em Marte|База на Марсе|قاعدة المريخ|火星基地|火星基地|Pangkalan Mars|화성 기지
Blue Glacier|நீல பனிப்பாறை|नीला ग्लेशियर|Glaciar Azul|Glacier Bleu|Blauer Gletscher|Geleira Azul|Синий ледник|النهر الجليدي الأزرق|蓝色冰川|青い氷河|Gletser Biru|푸른 빙하
Crystal Caves|படிக குகைகள்|क्रिस्टल गुफाएँ|Cuevas de Cristal|Grottes de Cristal|Kristallhöhlen|Cavernas de Cristal|Хрустальные пещеры|كهوف الكريستال|水晶洞穴|クリスタル洞窟|Gua Kristal|수정 동굴
Neon City|நியான் நகரம்|नियॉन शहर|Ciudad Neón|Ville Néon|Neonstadt|Cidade Neon|Неоновый город|مدينة النيون|霓虹都市|ネオンシティ|Kota Neon|네온 시티
Asteroid Run|விண்கல் ஓட்டம்|क्षुद्रग्रह दौड़|Ruta de Asteroides|Course d’Astéroïdes|Asteroidenlauf|Rota de Asteroides|Астероиды|سباق الكويكبات|小行星之旅|アステロイドラン|Lintasan Asteroid|소행성 질주
Roof of the World|உலகின் கூரை|दुनिया की छत|Techo del Mundo|Toit du Monde|Dach der Welt|Teto do Mundo|Крыша мира|سقف العالم|世界屋脊|世界の屋根|Atap Dunia|세계의 지붕
`;
