/* 하노이 · 하롱베이 4박 6일 여행 노트 + HooniWorks 파일관리 연동 */
const WEBPAGE_ID = 'wp-hanoi-travel-note';
const STORAGE_STATE_KEY = 'hanoi-travel-note-state-v1';

const KIND_LABELS = {
  plane: '항공',
  bed: '숙소',
  food: '식사',
  walk: '관광',
  wellness: '휴식',
  car: '이동',
  boat: '크루즈',
  golf: '골프',
  shop: '쇼핑',
  coffee: '카페',
  bag: '준비',
};

const DAYS = [
  { day: 0, label: 'DAY 1', date: '1.7 (목)', title: '하노이 입국과 시내 적응' },
  { day: 1, label: 'DAY 2', date: '1.8 (금)', title: '하롱베이 크루즈 첫날' },
  { day: 2, label: 'DAY 3', date: '1.9 (토)', title: '썬월드와 하노이 야시장' },
  { day: 3, label: 'DAY 4', date: '1.10 (일)', title: '피닉스 골프와 호캉스' },
  { day: 4, label: 'DAY 5', date: '1.11 (월)', title: '하노이 시내 투어와 출국' },
  { day: 5, label: 'DAY 6', date: '1.12 (화)', title: '인천 도착과 귀가' },
];

const STAYS = [
  {
    nightLabel: '1일차 (1.7 목)',
    name: '인터컨티넨탈 하노이 랜드마크 72',
    address: 'Keangnam Hanoi Landmark Tower, Hanoi',
    image: './assets/ic0.webp',
    note: '얼리 체크인과 짐 보관 문의',
  },
  {
    nightLabel: '2일차 (1.8 금)',
    name: '하롱베이 오버나이트 크루즈',
    address: 'Hạ Long Bay',
    image: './assets/ship1.webp',
    note: '선사와 선착장 확인 필요',
  },
  {
    nightLabel: '3일차 (1.9 토)',
    name: '신라 모노그램 하노이',
    address: 'Shilla Monogram Hanoi',
    image: './assets/sm0.webp',
    note: '체크인 15:00 · 체크아웃 12:00',
  },
  {
    nightLabel: '4일차 (1.10 일)',
    name: '신라 모노그램 하노이 (2박째)',
    address: 'Shilla Monogram Hanoi',
    image: './assets/sm0.webp',
    note: '체크인 15:00 · 체크아웃 12:00',
  },
  {
    nightLabel: '추가 숙소',
    name: '하노이 오크우드 호텔',
    address: 'Oakwood Residence Hanoi, Tay Ho, Hanoi',
    image: './assets/oakwood.jpg',
    note: '오크우드 레지던스 하노이 (떠이호)',
  },
  {
    nightLabel: '추가 숙소',
    name: '하노이 L7 호텔',
    address: 'L7 West Lake Hanoi by LOTTE, Tay Ho, Hanoi',
    image: './assets/l7.jpg',
    note: 'L7 웨스트 레이크 하노이 바이 롯데',
  },
];

const STEPS = [
  // DAY 1
  { id: 'step1', day: 0, start: '06:20', end: '09:40', kind: 'plane', title: '인천 출발 · 하노이 도착', place: 'Noi Bai International Airport Terminal 2', info: '9G 411 · 인천 T1 → 하노이 T2\n입국 후 픽업 차량 확인, 유심·eSIM 개통과 환전. 출발과 도착 모두 현지 시각입니다.', stay: -1, team: '함께' },
  { id: 'step2', day: 0, start: '11:00', end: '', kind: 'bed', title: '호텔 도착 · 짐 보관', place: 'Keangnam Hanoi Landmark Tower, Hanoi', info: '얼리 체크인이 어려우면 짐을 맡기고 로얄시티로 출발해요. 이동은 약 30분을 잡아두세요.', stay: 0, team: '함께' },
  { id: 'step3', day: 0, start: '12:00', end: '13:00', kind: 'food', title: '로얄시티에서 점심', place: 'Vincom Mega Mall Royal City, Hanoi', info: '지영 님 합류 · 지하 2층 식당가에서 베트남 음식', stay: -1, team: '함께' },
  { id: 'step4', day: 0, start: '13:00', end: '14:00', kind: 'shop', title: '로얄시티 쇼핑', place: 'Vincom Mega Mall Royal City, Hanoi', info: '마트, 아이스링크, 카페 중 가고 싶은 곳 두세 군데를 골라요.', stay: -1, team: '함께' },
  { id: 'step5', day: 0, start: '14:00', end: '15:30', kind: 'wellness', title: '베트남식 샴푸 마사지', place: 'Gội đầu dưỡng sinh Royal City Hanoi', info: '근처에서 60~90분 체험. 일찍 체크인하려면 쇼핑과 순서를 바꿔요.', stay: -1, team: '함께' },
  { id: 'step6', day: 0, start: '15:30', end: '16:30', kind: 'bed', title: '체크인 · 객실 휴식', place: 'Keangnam Hanoi Landmark Tower, Hanoi', info: '프런트에서 맡긴 짐을 찾아 객실로 이동해요.', stay: 0, team: '함께' },
  { id: 'step7', day: 0, start: '16:30', end: '17:30', kind: 'coffee', title: '더 하이브 라운지 망고 빙수', place: 'The Hive Lounge InterContinental Hanoi Landmark72', info: '망고 빙수 판매 여부 확인 · +84 24 3698 8888', stay: -1, team: '함께' },
  { id: 'step8', day: 0, start: '18:30', end: '21:00', kind: 'food', title: '미딩 거리 저녁 식사', place: 'Mỹ Đình, Hà Nội', info: '윤창 님 합류 · 식당 예약 확인 후 내일 픽업에 맞춰 일찍 쉬어요.', stay: -1, team: '함께' },
  // DAY 2
  { id: 'step9', day: 1, start: '07:00', end: '08:30', kind: 'bed', title: '조식 · 체크아웃과 크루즈 픽업', place: 'Keangnam Hanoi Landmark Tower, Hanoi', info: '큰 캐리어는 이름표를 달아 윤창 님께 맡기거나 컨시어지에 보관해요. 다음 숙소 인계 방법을 확인하세요.', stay: 0, team: '함께' },
  { id: 'step10', day: 1, start: '08:30', end: '11:30', kind: 'car', title: '하롱베이 선착장 이동', place: 'Hạ Long Bay', info: '크루즈 전용 차량 · 약 2시간 30분~3시간, 휴게소 1회. 정확한 선착장과 픽업 시간은 예약처에서 확인해요.', stay: -1, team: '함께' },
  { id: 'step11', day: 1, start: '12:00', end: '', kind: 'boat', title: '크루즈 승선', place: 'Hạ Long Bay', info: '방한복과 멀미약, 보조배터리를 챙겨요. 안개에 따라 일정이 바뀔 수 있어요.', stay: 1, team: '함께' },
  { id: 'step12', day: 1, start: '13:00', end: '', kind: 'boat', title: '선상 식사와 액티비티', place: 'Hạ Long Bay', info: '선사 일정에 따라 동굴 탐험, 카약이나 뱀부보트, 쿠킹 클래스와 저녁 식사. 갑판에서는 겉옷을 입어요.', stay: 1, team: '함께' },
  // DAY 3
  { id: 'step13', day: 2, start: '10:30', end: '11:30', kind: 'boat', title: '크루즈 하선', place: 'Hạ Long Bay', info: '조식 후 객실에 여권, 충전기, 개인 짐을 두고 내리지 않았는지 확인해요.', stay: 1, team: '함께' },
  { id: 'step14', day: 2, start: '12:00', end: '15:00', kind: 'walk', title: '썬월드 하롱', place: 'Sun World Ha Long Complex', info: '퀸 케이블카 · 썬힐 · 루지\n겨울철 운영 시간과 온라인 티켓을 확인해요. 문의 0989 200 699', stay: -1, team: '함께' },
  { id: 'step15', day: 2, start: '15:30', end: '18:30', kind: 'car', title: '하노이로 복귀', place: 'Hà Nội', info: '토요일 오후 시내로 들어갈 때 정체를 감안해 여유 있게 출발해요.', stay: -1, team: '함께' },
  { id: 'step16', day: 2, start: '18:30', end: '19:00', kind: 'bed', title: '호텔 체크인', place: 'Shilla Monogram Hanoi', info: '미리 보낸 큰 캐리어가 도착했는지 프런트에서 확인해요.', stay: 2, team: '함께' },
  { id: 'step17', day: 2, start: '19:30', end: '21:30', kind: 'food', title: '호안끼엠 야시장 · 타히엔 거리', place: 'Tạ Hiện, Hoàn Kiếm, Hà Nội', info: '맥주거리에서 저녁 식사. 다음 날 새벽에 일어나는 골프팀은 밤 10시 전 복귀해요.', stay: -1, team: '함께' },
  // DAY 4
  { id: 'step18', day: 3, start: '04:40', end: '', kind: 'bag', title: '기상 · 라운드 준비', place: 'Shilla Monogram Hanoi', info: '전날 요청한 조식 도시락과 간식, 바람막이, 장갑을 챙겨요.', stay: 2, team: '골프팀' },
  { id: 'step19', day: 3, start: '05:15', end: '', kind: 'car', title: '호텔에서 출발', place: 'Shilla Monogram Hanoi', info: '지훈 · 윤창 · 지영 님과 피닉스 골프 리조트까지 차량으로 약 1시간~1시간 30분 이동해요.', stay: 2, team: '골프팀' },
  { id: 'step20', day: 3, start: '06:35', end: '', kind: 'golf', title: '피닉스 CC 체크인', place: 'Phoenix Golf Resort, Hòa Bình', info: '락커, 카트, 캐디 배정을 확인하고 티업을 준비해요.', stay: -1, team: '골프팀' },
  { id: 'step21', day: 3, start: '07:00', end: '', kind: 'golf', title: '챔피언 코스 티업', place: 'Phoenix Golf Resort, Hòa Bình', info: '3인 플레이 예약 확인 · 골프화, 장갑, 모자', stay: -1, team: '골프팀' },
  { id: 'step22', day: 3, start: '07:30', end: '16:00', kind: 'wellness', title: '조식 · 실내 수영장 · 스파', place: 'Shilla Monogram Hanoi', info: '수현 · 리안 님의 호텔 휴식 시간. 수영복과 수건, 여벌 겉옷을 챙겨요.', stay: 3, team: '호캉스팀' },
  { id: 'step23', day: 3, start: '11:45', end: '12:30', kind: 'food', title: '라운드 종료 · 클럽하우스 점심', place: 'Phoenix Golf Resort, Hòa Bình', info: '18홀 예상 종료 시각에 맞춰 점심 식사 후 하노이로 출발해요.', stay: -1, team: '골프팀' },
  { id: 'step24', day: 3, start: '14:00', end: '', kind: 'bed', title: '호텔 복귀 후 휴식', place: 'Shilla Monogram Hanoi', info: '샤워 후 저녁에 합류하기 전까지 쉬어요.', stay: 3, team: '골프팀' },
  { id: 'step25', day: 3, start: '17:00', end: '19:30', kind: 'food', title: '루프탑 노을과 저녁 식사', place: 'Shilla Monogram Hanoi', info: '두 팀이 다시 만나요. 35층 루프탑과 저녁 식사 예약을 확인하고 따뜻한 겉옷을 준비해요.', stay: 3, team: '함께' },
  // DAY 5
  { id: 'step26', day: 4, start: '08:30', end: '09:30', kind: 'bed', title: '조식 · 체크아웃 · 짐 정리', place: 'Shilla Monogram Hanoi', info: '차량에 캐리어를 싣거나 프런트에 보관해요.', stay: 3, team: '함께' },
  { id: 'step27', day: 4, start: '10:00', end: '12:00', kind: 'walk', title: '호안끼엠 호수 산책과 시내 관광', place: 'Hoàn Kiếm Lake, Hà Nội', info: '월요일 휴관 여부를 확인한 뒤 문묘, 호아로 수용소, 성 요셉 성당 중에서 골라요.', stay: -1, team: '함께' },
  { id: 'step28', day: 4, start: '12:30', end: '14:00', kind: 'food', title: '하노이에서 점심', place: 'Hoàn Kiếm, Hà Nội', info: '지영 님 점심시간에 맞춰 가까운 식당에서 합류해요.', stay: -1, team: '함께' },
  { id: 'step29', day: 4, start: '14:00', end: '16:30', kind: 'coffee', title: '구시가 카페 투어 · 기념품 쇼핑', place: 'Old Quarter, Hanoi', info: '에그커피나 코코넛커피로 쉬어 가고 기념품 구매를 마무리해요.', stay: -1, team: '함께' },
  { id: 'step30', day: 4, start: '17:00', end: '18:15', kind: 'food', title: '이른 저녁 식사', place: 'Hoàn Kiếm, Hà Nội', info: '공항으로 가기 전 마지막 식사. 보관한 짐을 찾을 시간도 남겨두세요.', stay: -1, team: '함께' },
  { id: 'step31', day: 4, start: '18:15', end: '', kind: 'car', title: '노이바이 공항으로 출발', place: 'Noi Bai International Airport Terminal 2', info: '이동 약 45~60분 · 19시 15분경 T2 도착 예정. 여권과 위탁 수하물 허용량을 확인해요.', stay: -1, team: '함께' },
  { id: 'step32', day: 4, start: '22:20', end: '', kind: 'plane', title: '하노이 출발', place: 'Noi Bai International Airport Terminal 2', info: '9G 410 · 하노이 T2 → 인천 T1\n기내 숙박 · 게이트와 탑승 시간을 확인해요.', stay: -1, team: '함께' },
  // DAY 6
  { id: 'step33', day: 5, start: '04:30', end: '', kind: 'plane', title: '인천국제공항 도착', place: 'Incheon International Airport Terminal 1', info: '9G 410 · 제1여객터미널\n공항버스 첫차 또는 주차 위치를 확인해요.', stay: -1, team: '함께' },
  { id: 'step34', day: 5, start: '04:30', end: '05:30', kind: 'bag', title: '입국 심사 · 수하물 수령과 귀가', place: 'Incheon International Airport Terminal 1', info: '세관 통과 후 외투와 면세품을 확인하고 한국 유심이나 eSIM으로 전환해요.', stay: -1, team: '함께' },
];

const PACKING_GROUPS = [
  { group: '출발 전', items: ['여권과 항공권', '유심 또는 eSIM', '공항 픽업 차량 확인', '호텔 예약 확인서', '해외 결제 카드와 환전'] },
  { group: '크루즈', items: ['선착장과 픽업 시간 확인', '1박용 작은 가방과 세면도구', '캐리어 이름표와 짐 인계', '경량 패딩과 바람막이', '멀미약과 상비약', '충전기와 보조배터리'] },
  { group: '골프와 휴식', items: ['썬월드 운영 시간과 입장권', '골프 3인 예약 확인', '골프화, 장갑, 모자', '조식 도시락 요청', '수영복, 수건, 여벌 옷'] },
  { group: '귀국 전', items: ['위탁 수하물 무게 확인', '공항 이동 차량 확인', '귀가 교통편과 주차 위치', '한국 유심 전환'] },
].map((g, gi) => ({
  group: g.group,
  items: g.items.map((title, ii) => ({ id: `pack${gi}_${ii}`, title })),
}));

const PASSPORTS = [
  {
    nameKo: '김지훈',
    surname: 'KIM',
    givenNames: 'JIHOON',
    passportNo: 'M966D4842',
    birth: '1981.11.15',
    sex: 'M',
    issued: '2023.06.27',
    expiry: '2033.06.27',
    fileId: 'file-hanoi-passport-jihoon',
  },
  {
    nameKo: '강수현',
    surname: 'KANG',
    givenNames: 'SOO HYUN',
    passportNo: 'M563R4028',
    birth: '1983.02.27',
    sex: 'F',
    issued: '2024.06.04',
    expiry: '2034.06.04',
    fileId: 'file-hanoi-passport-soohyun',
  },
  {
    nameKo: '김리안',
    surname: 'KIM',
    givenNames: 'RIAN',
    passportNo: 'M415R5259',
    birth: '2015.06.04',
    sex: 'F',
    issued: '2024.06.04',
    expiry: '2029.06.04',
    fileId: 'file-hanoi-passport-rian',
  },
];

const ETICKET = {
  passenger: 'KIM/JIHOON MR',
  ticketNumber: '8099017189035',
  bookingRef9G: '52KQXE',
  bookingRef1B: 'MCYWMA',
  issueDate: '09NOV26',
  issuePlace: 'TIDE SQUARE SEOUL KR (17300091)',
  payment: 'VISA (****8179) / KRVN2606B',
  totalAmount: 'KRW 422,000',
  fareDetail: '운임 KRW 199,500 + 세금·수수료 (24000BP / 33800JC / 2700C4 / 162000YQ)',
  fileId: 'file-hanoi-eticket-jihoon',
  flights: [
    {
      label: '출국편',
      flightNo: '9G 411',
      airline: 'SUN PHUQUOC AIRWAYS',
      from: '인천 (ICN · T1)',
      depTime: '2027.01.07 (목) 06:20',
      to: '하노이 (HAN · T2)',
      arrTime: '2027.01.07 (목) 09:40',
      cabin: 'ECONOMY/O',
      status: 'CONFIRMED',
      baggage: '1PC',
      fareBasis: 'OMESR0KB',
    },
    {
      label: '귀국편',
      flightNo: '9G 410',
      airline: 'SUN PHUQUOC AIRWAYS',
      from: '하노이 (HAN · T2)',
      depTime: '2027.01.11 (월) 22:20',
      to: '인천 (ICN · T1)',
      arrTime: '2027.01.12 (화) 04:30',
      cabin: 'ECONOMY/U',
      status: 'CONFIRMED',
      baggage: '1PC',
      fareBasis: 'UMELR0KB',
    },
  ],
};

let currentTab = 'itinerary';
let itineraryView = 'detail'; // 'detail' | 'compact'
let currentDay = 0;
let currentTeam = '전체';
let fileFilterType = 'all';
let fileSearch = '';
let connectedFiles = [];
let filesLoading = false;
let editingMemoId = null;
const expandedStepFiles = {};

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_STATE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveState(next) {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(next));
  } catch {}
}

let userState = loadState();
if (!userState.statuses) userState.statuses = {};
if (!userState.memos) userState.memos = {};
if (!userState.packing) userState.packing = {};
if (!Array.isArray(userState.steps)) userState.steps = STEPS.map(s => ({ ...s }));

function getAllSteps() {
  return [...userState.steps].sort((a, b) => a.day - b.day || String(a.start || '').localeCompare(String(b.start || '')));
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

function mapUrl(place) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place);
}

function searchUrl(place) {
  return 'https://www.google.com/search?q=' + encodeURIComponent(place);
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function updateBadges() {
  const stepCntEl = document.getElementById('cnt-steps');
  if (stepCntEl) stepCntEl.textContent = String(userState.steps.length);

  const totalPack = PACKING_GROUPS.reduce((acc, g) => acc + g.items.length, 0);
  const checkedPack = PACKING_GROUPS.reduce((acc, g) => acc + g.items.filter(it => userState.packing[it.id]).length, 0);
  const packEl = document.getElementById('cnt-packing');
  if (packEl) packEl.textContent = `${checkedPack}/${totalPack}`;

  const fCnt = document.getElementById('cnt-files');
  const hCnt = document.getElementById('hero-file-count');
  if (fCnt) fCnt.textContent = String(connectedFiles.length);
  if (hCnt) hCnt.textContent = String(connectedFiles.length);
}

async function fetchConnectedFiles() {
  if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) return;
  filesLoading = true;
  if (currentTab === 'files') render();
  try {
    const all = await hwConvex.call('query', 'files:listFiles', { limit: 300 });
    if (Array.isArray(all)) {
      connectedFiles = all.filter(f => f.webpageId === WEBPAGE_ID);
      updateBadges();
    }
  } catch (err) {
    console.warn('Failed to fetch connected files:', err);
  } finally {
    filesLoading = false;
    if (['files', 'docs', 'itinerary'].includes(currentTab)) render();
  }
}

async function uploadConnectedFile(file, stepMeta = null) {
  if (!file) return;
  if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
    showToast('Convex 클라우드 연결이 필요합니다.');
    return;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mime = file.type || '';
  let fileType = '디자인·기타';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) fileType = '사진';
  else if (mime.startsWith('video/') || ['mp4', 'mov', 'webm'].includes(ext)) fileType = '영상';
  else if (mime.includes('pdf') || mime.startsWith('text/') || ['pdf', 'doc', 'docx', 'txt', 'md', 'xlsx'].includes(ext)) fileType = '문서';

  const tags = ['하노이', '여행노트'];
  let memo = '하노이·하롱베이 여행 노트에서 업로드됨';
  if (stepMeta?.stepId) {
    tags.push(`day-${Number(stepMeta.day) + 1}`, `step:${stepMeta.stepId}`);
    memo = `[DAY ${Number(stepMeta.day) + 1}] ${stepMeta.title || '일정 첨부'}`;
  }

  const fileId = `file-hanoi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const tempUrl = fileType === '사진' ? URL.createObjectURL(file) : '';
  const optimistic = {
    fileId,
    webpageId: WEBPAGE_ID,
    title: file.name.replace(/\.[^.]+$/, ''),
    fileName: file.name,
    fileType,
    mimeType: mime,
    sizeBytes: file.size,
    url: tempUrl,
    memo,
    tags,
    updatedAt: new Date().toISOString(),
  };

  connectedFiles = [optimistic, ...connectedFiles];
  updateBadges();
  render();

  try {
    showToast('파일을 업로드하는 중...');
    const uploadUrl = await hwConvex.call('mutation', 'files:generateUploadUrl', {});
    const upRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': mime || 'application/octet-stream' },
      body: file,
    });
    if (!upRes.ok) throw new Error('업로드 실패');
    const { storageId } = await upRes.json();

    await hwConvex.call('mutation', 'files:upsertFile', {
      fileId,
      webpageId: WEBPAGE_ID,
      workspaceId: '',
      title: optimistic.title,
      fileName: file.name,
      fileType,
      mimeType: mime,
      sizeBytes: file.size,
      url: '',
      storageId,
      memo,
      tags,
      pinned: false,
    });

    showToast('업로드 완료!');
    await fetchConnectedFiles();
  } catch (err) {
    connectedFiles = connectedFiles.filter(f => f.fileId !== fileId);
    updateBadges();
    render();
    showToast(`업로드 오류: ${err.message || '알 수 없는 오류'}`);
  } finally {
    if (tempUrl) {
      try { URL.revokeObjectURL(tempUrl); } catch {}
    }
  }
}

async function deleteConnectedFile(fileId) {
  if (!fileId) return;
  if (typeof hwConvex !== 'object' || !hwConvex.isConfigured()) {
    showToast('클라우드 연결을 확인할 수 없습니다.');
    return;
  }
  try {
    await hwConvex.call('mutation', 'files:deleteFile', { fileId });
    connectedFiles = connectedFiles.filter(f => f.fileId !== fileId);
    updateBadges();
    render();
    showToast('첨부 파일을 삭제했습니다.');
    await fetchConnectedFiles();
  } catch (err) {
    showToast(`삭제 오류: ${err.message || '알 수 없는 오류'}`);
  }
}

async function downloadSingleFile(file) {
  if (!file?.url) {
    showToast('다운로드할 파일 URL이 없습니다.');
    return;
  }
  try {
    const res = await fetch(file.url);
    if (!res.ok) throw new Error('download failed');
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = file.fileName || `${file.title || 'download'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  } catch {
    window.open(file.url, '_blank', 'noopener,noreferrer');
  }
}

async function downloadMultipleFiles(files) {
  const targets = (files || []).filter(f => Boolean(f.url));
  if (!targets.length) {
    showToast('다운로드할 사진·파일이 없습니다.');
    return;
  }
  showToast(`다운로드를 시작합니다 (${targets.length}건)...`);
  for (let i = 0; i < targets.length; i++) {
    await downloadSingleFile(targets[i]);
    if (i < targets.length - 1) {
      await new Promise(r => setTimeout(r, 300));
    }
  }
  showToast(`총 ${targets.length}건 다운로드를 완료했습니다.`);
}

function stepAttachments(stepId) {
  const tag = `step:${stepId}`;
  return connectedFiles.filter(f => Array.isArray(f.tags) && f.tags.includes(tag));
}

function renderStepAttachments(s, atts) {
  if (!atts.length) return '';
  const isExpanded = Boolean(expandedStepFiles[s.id]);
  const photoCount = atts.filter(f => f.fileType === '사진').length;
  const docCount = atts.length - photoCount;
  const summaryParts = [];
  if (photoCount) summaryParts.push(`사진 ${photoCount}장`);
  if (docCount) summaryParts.push(`파일 ${docCount}개`);

  return `
    <div class="step-att-wrap">
      <div class="step-att-bar">
        <span class="step-att-summary">🖼️ 첨부 ${summaryParts.join(' · ')}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn sm" data-act="download-step-all" data-id="${esc(s.id)}">⬇️ 전체 저장</button>
          <button type="button" class="btn sm" data-act="toggle-step-files" data-id="${esc(s.id)}">
            ${isExpanded ? '접기 ▲' : `펼쳐서 크게 보기 (${atts.length}) ▼`}
          </button>
        </div>
      </div>
      ${isExpanded ? `
        <div class="step-att-expanded">
          ${atts.map(f => {
            const isImg = f.fileType === '사진' && f.url;
            const ext = (f.fileName || '').split('.').pop()?.toUpperCase() || 'FILE';
            return `
              <div class="step-exp-card">
                <button type="button" class="step-exp-preview" data-act="open-att-detail" data-file-id="${esc(f.fileId)}" data-id="${esc(s.id)}">
                  ${isImg
                    ? `<img src="${esc(f.url)}" alt="${esc(f.title)}" loading="lazy">`
                    : `<span class="file-ext">${esc(ext)}</span>`}
                </button>
                <div class="step-exp-body">
                  <div class="step-exp-title" title="${esc(f.fileName)}">${esc(f.title || f.fileName)}</div>
                  <div class="file-meta">${esc(f.fileType)}${f.sizeBytes ? ` · ${formatBytes(f.sizeBytes)}` : ''}</div>
                  <div class="step-exp-actions">
                    <button type="button" class="btn sm" data-act="open-att-detail" data-file-id="${esc(f.fileId)}" data-id="${esc(s.id)}">상세 보기</button>
                    <button type="button" class="btn sm" data-act="del-step-file" data-file-id="${esc(f.fileId)}" style="color:#c53030">삭제</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="step-att-strip">
          ${atts.map(f => {
            const isImg = f.fileType === '사진' && f.url;
            if (isImg) {
              return `
                <button type="button" class="step-thumb-btn" data-act="open-att-detail" data-file-id="${esc(f.fileId)}" data-id="${esc(s.id)}" title="${esc(f.fileName)}">
                  <img src="${esc(f.url)}" alt="${esc(f.title)}" loading="lazy">
                </button>
              `;
            }
            return `
              <button type="button" class="step-thumb-btn is-doc" data-act="open-att-detail" data-file-id="${esc(f.fileId)}" data-id="${esc(s.id)}" title="${esc(f.fileName)}">
                <span>📎</span><span class="step-att-name">${esc(f.fileName)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

function openAttachmentDetailModal(fileId, stepId = '') {
  const list = stepId ? stepAttachments(stepId) : connectedFiles;
  const idx = list.findIndex(f => f.fileId === fileId);
  const f = idx >= 0 ? list[idx] : connectedFiles.find(x => x.fileId === fileId);
  if (!f) return;

  const isImg = f.fileType === '사진' && f.url;
  const ext = (f.fileName || '').split('.').pop()?.toUpperCase() || 'FILE';
  const prevItem = idx > 0 ? list[idx - 1] : null;
  const nextItem = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const dateStr = f.updatedAt ? String(f.updatedAt).slice(0, 10) : '-';

  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-act="close-modal">
      <div class="detail-modal-card">
        <div class="modal-head">
          <h3>${esc(f.title || f.fileName)}</h3>
          <button type="button" class="btn sm" data-act="close-modal">닫기</button>
        </div>
        <div class="detail-stage">
          ${isImg
            ? `<img src="${esc(f.url)}" alt="${esc(f.title)}">`
            : `<div style="color:#fff;text-align:center;padding:24px"><div class="file-ext" style="margin:0 auto 10px;display:inline-block">${esc(ext)}</div><div>${esc(f.fileName)}</div></div>`}
          ${prevItem ? `<button type="button" class="detail-nav-btn prev" data-act="open-att-detail" data-file-id="${esc(prevItem.fileId)}" data-id="${esc(stepId)}" title="이전">‹</button>` : ''}
          ${nextItem ? `<button type="button" class="detail-nav-btn next" data-act="open-att-detail" data-file-id="${esc(nextItem.fileId)}" data-id="${esc(stepId)}" title="다음">›</button>` : ''}
        </div>
        <div class="kv-grid" style="margin-bottom:12px">
          <div class="kv-item"><span>파일명</span><strong>${esc(f.fileName)}</strong></div>
          <div class="kv-item"><span>분류 / 용량</span><strong>${esc(f.fileType)}${f.sizeBytes ? ` · ${formatBytes(f.sizeBytes)}` : ''}</strong></div>
          <div class="kv-item"><span>등록·수정일</span><strong>${esc(dateStr)}</strong></div>
          <div class="kv-item"><span>메모</span><strong>${esc(f.memo || '-')}</strong></div>
        </div>
        <div class="modal-actions" style="justify-content:space-between;flex-wrap:wrap">
          <button type="button" class="btn sm" data-act="del-step-file" data-file-id="${esc(f.fileId)}" style="color:#c53030">🗑️ 파일 삭제</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${f.url ? `<button type="button" class="btn sm" data-act="download-file" data-file-id="${esc(f.fileId)}">⬇️ 다운로드</button>` : ''}
            ${f.url ? `<a class="btn primary sm" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">원본 열기 ↗</a>` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderCompactItinerary() {
  const allSteps = getAllSteps();
  return `
    <div class="compact-days">
      ${DAYS.map(d => {
        const daySteps = allSteps.filter(s => s.day === d.day);
        return `
          <section class="compact-day-block">
            <div class="compact-day-head">
              <strong>${d.label} (${d.date}) · ${esc(d.title)}</strong>
              <span>${daySteps.length}개 일정</span>
            </div>
            ${daySteps.length ? daySteps.map(s => {
              const st = userState.statuses[s.id] || '예정';
              const stCls = st === '완료' ? 'done' : st === '안 함' ? 'skip' : '';
              return `
                <div class="compact-row ${st === '안 함' ? 'is-skip' : ''}">
                  <span class="compact-time">${esc(s.start)}${s.end ? `~${esc(s.end)}` : ''}</span>
                  <div class="compact-main">
                    <span class="badge teal">${esc(KIND_LABELS[s.kind] || s.kind)}</span>
                    ${s.team !== '함께' ? `<span class="badge team">${esc(s.team)}</span>` : ''}
                    <span class="compact-title" data-act="jump-day-detail" data-day="${d.day}">${esc(s.title)}</span>
                  </div>
                  <button class="status-btn ${stCls}" data-act="toggle-status" data-id="${s.id}">${st}</button>
                </div>
              `;
            }).join('') : `<div class="compact-row"><span class="compact-time">-</span><span class="file-meta">등록된 일정이 없습니다.</span><span></span></div>`}
          </section>
        `;
      }).join('')}
    </div>
  `;
}

function getStepMemos(stepId) {
  const raw = userState.memos[stepId];
  if (!raw) return [];
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t ? [{ id: `m-${stepId}-0`, text: t }] : [];
  }
  if (Array.isArray(raw)) {
    return raw.filter(m => m && m.text);
  }
  return [];
}

function renderItinerary() {
  const viewSwitch = `
    <div class="itinerary-top-bar">
      <div class="view-switch" role="tablist" aria-label="일정 보기 방식">
        <button type="button" class="${itineraryView === 'detail' ? 'active' : ''}" data-iview="detail">일별 상세 보기</button>
        <button type="button" class="${itineraryView === 'compact' ? 'active' : ''}" data-iview="compact">전체 간략 보기</button>
      </div>
      <button class="btn primary sm" data-act="new-step">+ 일정 추가</button>
    </div>
  `;

  if (itineraryView === 'compact') {
    return `${viewSwitch}${renderCompactItinerary()}`;
  }

  const dayMeta = DAYS[currentDay];
  let steps = getAllSteps().filter(s => s.day === currentDay);
  if (currentDay === 3 && currentTeam !== '전체') {
    steps = steps.filter(s => s.team === currentTeam);
  }

  return `
    ${viewSwitch}
    <div class="day-strip">
      ${DAYS.map(d => `
        <button class="day-pill ${d.day === currentDay ? 'active' : ''}" data-day="${d.day}">
          <strong>${d.label} · ${d.date}</strong>
          <span>${esc(d.title)}</span>
        </button>
      `).join('')}
    </div>

    <div class="day-header">
      <div>
        <h2>${dayMeta.label} — ${esc(dayMeta.title)}</h2>
        <p>${dayMeta.date} · 총 ${steps.length}개 일정</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${currentDay === 3 ? `
          <div class="team-filters">
            ${['전체', '함께', '골프팀', '호캉스팀'].map(t => `
              <button class="chip-btn ${currentTeam === t ? 'active' : ''}" data-team="${t}">${t}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>

    <div class="step-list">
      ${steps.length ? steps.map(s => {
        const st = userState.statuses[s.id] || '예정';
        const memos = getStepMemos(s.id);
        const isEditingMemo = editingMemoId === s.id;
        const stay = s.stay >= 0 ? STAYS[s.stay] : null;
        const stCls = st === '완료' ? 'is-done' : st === '안 함' ? 'is-skip' : '';
        const btnCls = st === '완료' ? 'done' : st === '안 함' ? 'skip' : '';
        const atts = stepAttachments(s.id);
        return `
          <article class="step-card ${stCls}">
            <div class="step-top">
              <div class="step-meta">
                <span class="step-time">${esc(s.start)}${s.end ? ` ~ ${esc(s.end)}` : ''}</span>
                <span class="badge teal">${esc(KIND_LABELS[s.kind] || s.kind)}</span>
                ${s.team !== '함께' ? `<span class="badge team">${esc(s.team)}</span>` : ''}
                ${stay ? `<span class="badge">${esc(stay.name)}</span>` : ''}
              </div>
              <button class="status-btn ${btnCls}" data-act="toggle-status" data-id="${s.id}">${st}</button>
            </div>
            <h3 class="step-title">${esc(s.title)}</h3>
            ${s.info ? `<p class="step-info">${esc(s.info)}</p>` : ''}
            ${memos.map(m => `
              <div class="step-memo-box">
                <span class="step-memo-text">📝 ${esc(m.text)}</span>
                ${isEditingMemo ? `<button type="button" class="btn sm" data-act="del-memo" data-id="${s.id}" data-memo-id="${esc(m.id)}" style="color:#c53030;flex-shrink:0">삭제</button>` : ''}
              </div>
            `).join('')}
            ${atts.length ? renderStepAttachments(s, atts) : ''}
            ${isEditingMemo ? `
              <div class="step-memo-edit">
                <input id="memo-input-${s.id}" type="text" value="" placeholder="추가할 메모를 입력하세요">
                <button type="button" class="btn primary sm" data-act="add-memo" data-id="${s.id}">추가</button>
                <button type="button" class="btn sm" data-act="cancel-memo">닫기</button>
              </div>
            ` : ''}
            <div class="step-actions">
              ${s.place ? `<a class="link-btn" href="${mapUrl(s.place)}" target="_blank" rel="noopener noreferrer">📍 지도</a>` : ''}
              <button class="link-btn" data-act="edit-memo" data-id="${s.id}">📝 ${memos.length ? `메모 수정 (${memos.length})` : '메모'}</button>
              <label class="link-btn" style="cursor:pointer">
                📎 사진·파일
                <input type="file" data-step-upload="${esc(s.id)}" hidden multiple>
              </label>
              <button class="link-btn" data-act="edit-step" data-id="${s.id}">✏️ 수정</button>
              <button class="link-btn" data-act="delete-step" data-id="${s.id}" style="color:#c53030">🗑️ 삭제</button>
            </div>
          </article>
        `;
      }).join('') : `<div class="empty-box">이 날짜에 등록된 일정이 없습니다. 상단 <strong>+ 일정 추가</strong>로 일정을 추가해 보세요.</div>`}
    </div>
  `;
}

function renderStays() {
  return `
    <div class="stays-grid">
      ${STAYS.map(st => `
        <article class="stay-card">
          ${st.image
            ? `<img class="stay-img" src="${esc(st.image)}" alt="${esc(st.name)}">`
            : `<div class="stay-img" style="display:flex;align-items:center;justify-content:center;background:var(--pale);color:var(--main-dark);font-weight:700;font-size:15px">🏨 ${esc(st.name)}</div>`}
          <div class="stay-body">
            <span class="badge teal" style="align-self:flex-start">${esc(st.nightLabel)}</span>
            <h3>${esc(st.name)}</h3>
            <div class="stay-addr">${esc(st.address)}</div>
            <div class="stay-note">${esc(st.note)}</div>
            <div class="stay-links">
              <a class="btn sm" href="${mapUrl(`${st.name} ${st.address}`)}" target="_blank" rel="noopener noreferrer">구글 지도</a>
              <a class="btn sm" href="${searchUrl(st.name)}" target="_blank" rel="noopener noreferrer">구글 검색</a>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

function renderPacking() {
  return PACKING_GROUPS.map(g => `
    <section class="packing-group">
      <h3>${esc(g.group)}</h3>
      <div class="packing-items">
        ${g.items.map(it => {
          const checked = Boolean(userState.packing[it.id]);
          return `
            <label class="pack-item ${checked ? 'checked' : ''}">
              <input type="checkbox" data-pack="${it.id}" ${checked ? 'checked' : ''}>
              <span>${esc(it.title)}</span>
            </label>
          `;
        }).join('')}
      </div>
    </section>
  `).join('');
}

function renderFiles() {
  const q = fileSearch.trim().toLowerCase();
  const filtered = connectedFiles.filter(f => {
    if (fileFilterType !== 'all' && f.fileType !== fileFilterType) return false;
    if (q) {
      const hay = [f.title, f.fileName, f.memo, ...(f.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <div class="files-toolbar">
      <div class="files-toolbar-row">
        <div>
          <strong>이 여행 노트에 등록된 파일 (${connectedFiles.length}건)</strong>
          <div class="file-meta">여권·항공권 및 일정에 첨부한 사진·문서를 한눈에 확인합니다.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn sm" data-act="download-all-photos">⬇️ 사진 전체 다운로드</button>
          <label class="btn primary sm" style="cursor:pointer">
            + 파일 직접 업로드
            <input id="direct-file-upload" type="file" hidden>
          </label>
        </div>
      </div>
      <div class="files-toolbar-row">
        <div class="team-filters">
          ${['all', '사진', '영상', '문서', '디자인·기타'].map(t => `
            <button class="chip-btn ${fileFilterType === t ? 'active' : ''}" data-ftype="${t}">${t === 'all' ? '전체' : t}</button>
          `).join('')}
        </div>
        <input id="file-search-input" class="search-input" type="text" value="${esc(fileSearch)}" placeholder="파일명, 메모, 태그 검색">
      </div>
    </div>

    ${filesLoading ? `<div class="empty-box">파일 목록을 불러오는 중입니다...</div>` :
      filtered.length ? `
        <div class="files-grid">
          ${filtered.map(f => {
            const isImg = f.fileType === '사진' && f.url;
            const ext = (f.fileName || '').split('.').pop()?.toUpperCase() || 'FILE';
            return `
              <article class="file-card">
                <div class="file-thumb">
                  ${isImg
                    ? `<img src="${esc(f.url)}" alt="${esc(f.title)}" loading="lazy">`
                    : `<span class="file-ext">${esc(ext)}</span>`}
                </div>
                <div class="file-body">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <span class="badge teal">${esc(f.fileType)}</span>
                    <span class="file-meta">${formatBytes(f.sizeBytes)}</span>
                  </div>
                  <h3 class="file-title">${esc(f.title)}</h3>
                  <div class="file-meta">${esc(f.fileName)}</div>
                  ${f.memo ? `<div class="file-memo">${esc(f.memo)}</div>` : ''}
                  ${f.tags?.length ? `<div class="file-tags">${f.tags.map(t => `<span class="file-tag">#${esc(t)}</span>`).join('')}</div>` : ''}
                  <div class="file-footer">
                    <button type="button" class="btn sm" data-act="open-att-detail" data-file-id="${esc(f.fileId)}">상세 보기</button>
                    <div style="display:flex;gap:6px">
                      ${f.url ? `<button type="button" class="btn sm" data-act="download-file" data-file-id="${esc(f.fileId)}">⬇️</button>` : ''}
                      <button type="button" class="btn sm" data-act="del-step-file" data-file-id="${esc(f.fileId)}" style="color:#c53030">삭제</button>
                    </div>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="empty-box">
          <p>등록된 파일이 아직 없습니다.</p>
          <p style="font-size:13px">위 <strong>+ 파일 직접 업로드</strong>를 눌러 사진이나 문서를 추가해 보세요.</p>
        </div>
      `
    }
  `;
}

function getFileUrlById(fileId) {
  const found = connectedFiles.find(f => f.fileId === fileId);
  return found?.url || '';
}

function renderDocs() {
  const ticketUrl = getFileUrlById(ETICKET.fileId);
  return `
    <section id="passports-sec" class="doc-section">
      <div class="doc-section-head">
        <h2>🛂 여권 정보 (3인)</h2>
      </div>
      <div class="passport-grid">
        ${PASSPORTS.map(p => {
          const engFull = `${p.surname} ${p.givenNames}`;
          const fileUrl = getFileUrlById(p.fileId);
          return `
            <article class="passport-card">
              <div class="passport-top">
                <div>
                  <h3 class="passport-name">${esc(p.nameKo)}</h3>
                  <div class="passport-eng">${esc(engFull)}</div>
                </div>
                <span class="badge teal">대한민국 (${esc(p.sex)})</span>
              </div>

              <div class="passport-num-box">
                <div>
                  <span style="display:block;font-size:11px;color:var(--muted)">여권번호</span>
                  <strong>${esc(p.passportNo)}</strong>
                </div>
                <button class="btn sm" data-copy="${esc(p.passportNo)}">복사</button>
              </div>

              <div class="kv-grid">
                <div class="kv-item"><span>생년월일</span><strong>${esc(p.birth)}</strong></div>
                <div class="kv-item"><span>만료일</span><strong>${esc(p.expiry)}</strong></div>
                <div class="kv-item"><span>발급일</span><strong>${esc(p.issued)}</strong></div>
                <div class="kv-item"><span>영문 성/이름</span><strong>${esc(p.surname)} / ${esc(p.givenNames)}</strong></div>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
                <button class="btn sm" data-copy="${esc(engFull)}">영문명 복사</button>
                ${fileUrl
                  ? `<a class="btn primary sm" href="${esc(fileUrl)}" target="_blank" rel="noopener noreferrer">여권 사본 보기 ↗</a>`
                  : `<span class="badge">클라우드 파일 로딩 중</span>`}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>

    <section id="tickets-sec" class="doc-section">
      <div class="doc-section-head">
        <h2>🎫 전자 항공권 (E-Ticket)</h2>
        ${ticketUrl
          ? `<a class="btn primary sm" href="${esc(ticketUrl)}" target="_blank" rel="noopener noreferrer">원본 확인서 보기 ↗</a>`
          : ''}
      </div>
      <article class="ticket-card">
        <div class="ticket-summary">
          <div class="ticket-pill">
            <span>승객</span>
            <strong>${esc(ETICKET.passenger)}</strong>
          </div>
          <div class="ticket-pill">
            <span>항공권 번호</span>
            <strong>${esc(ETICKET.ticketNumber)}</strong>
            <button class="btn sm" data-copy="${esc(ETICKET.ticketNumber)}">복사</button>
          </div>
          <div class="ticket-pill">
            <span>예약번호</span>
            <strong>(9G) ${esc(ETICKET.bookingRef9G)} · (1B) ${esc(ETICKET.bookingRef1B)}</strong>
            <button class="btn sm" data-copy="${esc(ETICKET.bookingRef9G)}">복사</button>
          </div>
        </div>

        <div class="flight-grid">
          ${ETICKET.flights.map(fl => `
            <div class="flight-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span class="badge teal">${esc(fl.label)} · ${esc(fl.flightNo)}</span>
                <span class="badge">${esc(fl.status)}</span>
              </div>
              <div class="flight-route">
                <span>${esc(fl.from)}</span>
                <span>→</span>
                <span>${esc(fl.to)}</span>
              </div>
              <div style="font-size:13px;font-weight:600;color:var(--main-dark)">
                ${esc(fl.depTime)} 출발 → ${esc(fl.arrTime)} 도착
              </div>
              <div class="flight-meta">
                <span>${esc(fl.airline)}</span>
                <span>· ${esc(fl.cabin)}</span>
                <span>· 수하물 ${esc(fl.baggage)}</span>
                <span>· 운임 ${esc(fl.fareBasis)}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="kv-grid">
          <div class="kv-item"><span>발권일 / 발권처</span><strong>${esc(ETICKET.issueDate)} · ${esc(ETICKET.issuePlace)}</strong></div>
          <div class="kv-item"><span>결제 / 총액</span><strong>${esc(ETICKET.totalAmount)} (${esc(ETICKET.payment)})</strong></div>
        </div>
        <div class="file-meta">${esc(ETICKET.fareDetail)}</div>
      </article>
    </section>
  `;
}

function openStepModal(stepId = null) {
  const existing = stepId ? userState.steps.find(s => s.id === stepId) : null;
  const s = existing || {
    id: '',
    day: currentDay,
    start: '12:00',
    end: '',
    kind: 'walk',
    team: currentDay === 3 && currentTeam !== '전체' ? currentTeam : '함께',
    title: '',
    place: '',
    info: '',
    stay: -1,
  };
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-act="close-modal">
      <div class="modal-card">
        <div class="modal-head">
          <h3>${existing ? '일정 수정' : '새 일정 추가'}</h3>
          <button type="button" class="btn sm" data-act="close-modal">닫기</button>
        </div>
        <form id="step-form">
          <input type="hidden" id="sf-id" value="${esc(s.id)}">
          <div class="form-grid">
            <div class="form-field">
              <label for="sf-day">날짜</label>
              <select id="sf-day">
                ${DAYS.map(d => `<option value="${d.day}" ${d.day === s.day ? 'selected' : ''}>${d.label} · ${d.date}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="sf-kind">분류</label>
              <select id="sf-kind">
                ${Object.entries(KIND_LABELS).map(([k, v]) => `<option value="${k}" ${k === s.kind ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="sf-start">시작 시간</label>
              <input id="sf-start" type="time" value="${esc(s.start)}" required>
            </div>
            <div class="form-field">
              <label for="sf-end">종료 시간 (선택)</label>
              <input id="sf-end" type="time" value="${esc(s.end || '')}">
            </div>
            <div class="form-field">
              <label for="sf-team">팀</label>
              <select id="sf-team">
                ${['함께', '골프팀', '호캉스팀'].map(t => `<option value="${t}" ${t === s.team ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="sf-stay">연결 숙소</label>
              <select id="sf-stay">
                <option value="-1" ${s.stay === -1 ? 'selected' : ''}>없음</option>
                ${STAYS.map((st, idx) => `<option value="${idx}" ${idx === s.stay ? 'selected' : ''}>${esc(st.nightLabel)} · ${esc(st.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field full">
              <label for="sf-title">일정 제목</label>
              <input id="sf-title" type="text" value="${esc(s.title)}" placeholder="예: 호안끼엠 야시장 구경" required>
            </div>
            <div class="form-field full">
              <label for="sf-place">장소 (구글 지도 검색용)</label>
              <input id="sf-place" type="text" value="${esc(s.place || '')}" placeholder="예: Hoàn Kiếm Lake, Hà Nội">
            </div>
            <div class="form-field full">
              <label for="sf-info">상세 내용 / 메모</label>
              <textarea id="sf-info" rows="3" placeholder="예약 정보, 준비물, 이동 시간 등을 입력하세요">${esc(s.info || '')}</textarea>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn" data-act="close-modal">취소</button>
            <button type="submit" class="btn primary">${existing ? '수정 저장' : '일정 추가'}</button>
          </div>
        </form>
      </div>
    </div>
  `;
  document.getElementById('sf-title')?.focus();
}

function closeStepModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function render() {
  document.querySelectorAll('.main-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === currentTab);
  });
  const root = document.getElementById('tab-content');
  if (!root) return;
  if (currentTab === 'itinerary') root.innerHTML = renderItinerary();
  else if (currentTab === 'docs') root.innerHTML = renderDocs();
  else if (currentTab === 'stays') root.innerHTML = renderStays();
  else if (currentTab === 'packing') root.innerHTML = renderPacking();
  else root.innerHTML = renderFiles();
  updateBadges();
}

document.addEventListener('click', (e) => {
  const jumpBtn = e.target.closest('[data-jump]');
  if (jumpBtn) {
    pushNavState();
    currentTab = 'docs';
    render();
    const targetId = jumpBtn.dataset.jump;
    requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return;
  }

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    const val = copyBtn.dataset.copy || '';
    if (val && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(val).then(() => showToast(`복사됨: ${val}`)).catch(() => showToast(val));
    } else if (val) {
      showToast(val);
    }
    return;
  }

  const tabBtn = e.target.closest('.main-tab');
  if (tabBtn) {
    if (tabBtn.dataset.tab !== currentTab) pushNavState();
    currentTab = tabBtn.dataset.tab;
    render();
    if (currentTab === 'files' && !connectedFiles.length && !filesLoading) {
      fetchConnectedFiles();
    }
    return;
  }

  const iviewBtn = e.target.closest('[data-iview]');
  if (iviewBtn) {
    const nextView = iviewBtn.dataset.iview || 'detail';
    if (nextView !== itineraryView) pushNavState();
    itineraryView = nextView;
    render();
    return;
  }

  const dayBtn = e.target.closest('.day-pill');
  if (dayBtn) {
    const nextDay = Number(dayBtn.dataset.day);
    if (nextDay !== currentDay) pushNavState();
    currentDay = nextDay;
    render();
    return;
  }

  const teamBtn = e.target.closest('[data-team]');
  if (teamBtn) {
    currentTeam = teamBtn.dataset.team;
    render();
    return;
  }

  const ftypeBtn = e.target.closest('[data-ftype]');
  if (ftypeBtn) {
    fileFilterType = ftypeBtn.dataset.ftype;
    render();
    return;
  }

  const actBtn = e.target.closest('[data-act]');
  if (!actBtn) return;
  const act = actBtn.dataset.act;
  const id = actBtn.dataset.id;

  if (act === 'toggle-status') {
    const order = ['예정', '완료', '안 함'];
    const cur = userState.statuses[id] || '예정';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    userState.statuses[id] = next;
    saveState(userState);
    render();
  } else if (act === 'edit-memo') {
    editingMemoId = editingMemoId === id ? null : id;
    render();
    if (editingMemoId) document.getElementById(`memo-input-${id}`)?.focus();
  } else if (act === 'cancel-memo') {
    editingMemoId = null;
    render();
  } else if (act === 'add-memo') {
    const inp = document.getElementById(`memo-input-${id}`);
    const text = (inp?.value || '').trim();
    if (!text) {
      showToast('메모 내용을 입력하세요.');
      inp?.focus();
      return;
    }
    const list = getStepMemos(id);
    list.push({ id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text });
    userState.memos[id] = list;
    saveState(userState);
    showToast('메모를 추가했습니다.');
    render();
    document.getElementById(`memo-input-${id}`)?.focus();
  } else if (act === 'del-memo') {
    const memoId = actBtn.dataset.memoId;
    const list = getStepMemos(id).filter(m => m.id !== memoId);
    userState.memos[id] = list;
    saveState(userState);
    showToast('메모를 삭제했습니다.');
    render();
  } else if (act === 'new-step') {
    openStepModal(null);
  } else if (act === 'edit-step') {
    openStepModal(id);
  } else if (act === 'delete-step') {
    const target = userState.steps.find(s => s.id === id);
    if (!target) return;
    if (!confirm(`"${target.title}" 일정을 삭제하시겠습니까?`)) return;
    userState.steps = userState.steps.filter(s => s.id !== id);
    saveState(userState);
    showToast('일정을 삭제했습니다.');
    render();
  } else if (act === 'close-modal') {
    if (e.target.classList.contains('modal-backdrop') || actBtn.tagName === 'BUTTON') {
      closeStepModal();
    }
  } else if (act === 'jump-day-detail') {
    pushNavState();
    currentDay = Number(actBtn.dataset.day ?? 0);
    itineraryView = 'detail';
    render();
  } else if (act === 'confirm-exit-page') {
    allowPageExit = true;
    closeStepModal();
    const backSteps = (history.state?.depth || 1) + 1;
    history.go(-backSteps);
  } else if (act === 'toggle-step-files') {
    expandedStepFiles[id] = !expandedStepFiles[id];
    render();
  } else if (act === 'open-att-detail') {
    openAttachmentDetailModal(actBtn.dataset.fileId, id || '');
  } else if (act === 'download-file') {
    const target = connectedFiles.find(f => f.fileId === actBtn.dataset.fileId);
    if (target) downloadSingleFile(target);
  } else if (act === 'download-step-all') {
    downloadMultipleFiles(stepAttachments(id));
  } else if (act === 'download-all-photos') {
    const photos = connectedFiles.filter(f => f.fileType === '사진' && f.url);
    downloadMultipleFiles(photos);
  } else if (act === 'del-step-file') {
    const fileId = actBtn.dataset.fileId;
    if (fileId && confirm('이 첨부 파일을 삭제하시겠습니까?')) {
      closeStepModal();
      deleteConnectedFile(fileId);
    }
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'step-form') return;
  e.preventDefault();
  const id = document.getElementById('sf-id')?.value.trim();
  const title = document.getElementById('sf-title')?.value.trim();
  if (!title) return;
  const payload = {
    id: id || `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    day: Number(document.getElementById('sf-day')?.value ?? currentDay),
    start: document.getElementById('sf-start')?.value || '12:00',
    end: document.getElementById('sf-end')?.value || '',
    kind: document.getElementById('sf-kind')?.value || 'walk',
    team: document.getElementById('sf-team')?.value || '함께',
    stay: Number(document.getElementById('sf-stay')?.value ?? -1),
    title,
    place: document.getElementById('sf-place')?.value.trim() || '',
    info: document.getElementById('sf-info')?.value.trim() || '',
  };
  const idx = userState.steps.findIndex(s => s.id === payload.id);
  if (idx >= 0) {
    userState.steps[idx] = payload;
  } else {
    userState.steps.push(payload);
  }
  currentDay = payload.day;
  saveState(userState);
  closeStepModal();
  showToast(idx >= 0 ? '일정을 수정했습니다.' : '새 일정을 추가했습니다.');
  render();
});

document.addEventListener('change', async (e) => {
  if (e.target.matches('[data-pack]')) {
    const id = e.target.dataset.pack;
    userState.packing[id] = e.target.checked;
    saveState(userState);
    render();
  } else if (e.target.id === 'direct-file-upload') {
    const file = e.target.files?.[0];
    if (file) await uploadConnectedFile(file);
    e.target.value = '';
  } else if (e.target.matches('[data-step-upload]')) {
    const stepId = e.target.dataset.stepUpload;
    const stepObj = userState.steps.find(s => s.id === stepId);
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      await uploadConnectedFile(f, {
        stepId,
        day: stepObj?.day ?? currentDay,
        title: stepObj?.title || '',
      });
    }
    e.target.value = '';
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'file-search-input') {
    fileSearch = e.target.value;
    render();
    const el = document.getElementById('file-search-input');
    if (el) {
      el.focus();
      el.setSelectionRange(fileSearch.length, fileSearch.length);
    }
  }
});

function openAdminLoginPrompt() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-act="close-modal">
      <div class="modal-card" style="max-width:400px;text-align:center">
        <div class="modal-head">
          <h3>🔒 로그인이 필요합니다</h3>
          <button type="button" class="btn sm" data-act="close-modal">닫기</button>
        </div>
        <p style="font-size:14px;color:var(--muted);margin-bottom:16px">
          관리자(어드민) 메뉴는 웹페이지에서 직접 접근할 수 없습니다.<br>
          관리자 계정으로 로그인한 뒤 이용해 주세요.
        </p>
        <div class="modal-actions" style="justify-content:center">
          <button type="button" class="btn primary" data-act="close-modal">확인</button>
        </div>
      </div>
    </div>
  `;
}

function checkAdminHashGuard() {
  const h = (window.location.hash || '').replace(/^#/, '').toLowerCase();
  const qp = new URLSearchParams(window.location.search);
  const adminTargets = ['admin', 'files', 'webpages', 'dashboard', 'settings'];
  if (adminTargets.includes(h) || qp.has('admin') || qp.has('webpageId')) {
    try {
      history.replaceState(null, '', window.location.pathname);
    } catch {}
    openAdminLoginPrompt();
  }
}

const navStack = [];
let allowPageExit = false;
let guardArmedWithGesture = false;

function pushNavState() {
  navStack.push({ tab: currentTab, day: currentDay, view: itineraryView });
  if (navStack.length > 30) navStack.shift();
  armBackGuardOnGesture();
}

function armBackGuardOnGesture() {
  if (guardArmedWithGesture || allowPageExit) return;
  if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return;
  }
  guardArmedWithGesture = true;
  try {
    const nextDepth = (history.state?.depth || 0) + 1;
    history.pushState({ hanoiGuard: true, depth: nextDepth }, '', window.location.href);
  } catch {}
}

function openExitConfirmModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-act="close-modal">
      <div class="modal-card" data-exit-modal="1" style="max-width:380px;text-align:center">
        <div class="modal-head">
          <h3>여행 노트를 나가시겠습니까?</h3>
          <button type="button" class="btn sm" data-act="close-modal">닫기</button>
        </div>
        <p style="font-size:14px;color:var(--muted);margin-bottom:16px">
          현재 페이지를 벗어나 이전 화면으로 이동합니다.
        </p>
        <div class="modal-actions" style="justify-content:center">
          <button type="button" class="btn" data-act="close-modal">머무르기</button>
          <button type="button" class="btn primary" data-act="confirm-exit-page">나가기</button>
        </div>
      </div>
    </div>
  `;
}

function initBackGuard() {
  try {
    history.replaceState({ hanoiRoot: true, depth: 0 }, '', window.location.href);
    history.pushState({ hanoiGuard: true, depth: 1 }, '', window.location.href);
  } catch {}

  ['click', 'touchend', 'pointerup', 'keydown'].forEach(evt => {
    window.addEventListener(evt, armBackGuardOnGesture, { passive: true });
  });

  window.addEventListener('popstate', (e) => {
    if (allowPageExit) return;

    try {
      const nextDepth = (e.state?.depth || 0) + 1;
      history.pushState({ hanoiGuard: true, depth: nextDepth }, '', window.location.href);
    } catch {}

    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && modalRoot.children.length > 0) {
      closeStepModal();
      return;
    }

    if (editingMemoId !== null) {
      editingMemoId = null;
      render();
      return;
    }

    const openStepIds = Object.keys(expandedStepFiles).filter(k => expandedStepFiles[k]);
    if (openStepIds.length > 0) {
      for (const k of openStepIds) expandedStepFiles[k] = false;
      render();
      return;
    }

    if (navStack.length > 0) {
      const prev = navStack.pop();
      currentTab = prev.tab;
      currentDay = prev.day;
      itineraryView = prev.view;
      render();
      return;
    }

    openExitConfirmModal();
  });
}

window.addEventListener('hashchange', checkAdminHashGuard);

render();
checkAdminHashGuard();
initBackGuard();
fetchConnectedFiles();
