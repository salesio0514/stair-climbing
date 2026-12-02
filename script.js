
/* =========================================================
   STAIR TRAINING
   Stair Training · Short Track
   ========================================================= */

const $ = id => document.getElementById(id);

const STORAGE_KEY = "stair-project-records-v1";

let records = loadRecords();
let statsDate = new Date();

let workout = null;
let timerInterval = null;
let countdownInterval = null;
let toastTimeout = null;
let musicObjectURL = null;

const pad = n => String(n).padStart(2, "0");

const localISO = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;


/* =========================================================
   데이터 저장 및 불러오기
   ========================================================= */

function loadRecords() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(saved)) return [];

    return saved.map(record => {
      const oldSteps = Number(record.steps) || 0;
      const oldFloors = Number(record.floors) || 0;
      const oldHeight = Number(record.height) || 0;

      const laps = Array.isArray(record.laps)
        ? record.laps
        : [];

      return {
        ...record,

        id: record.id || Date.now() + Math.random(),

        steps: oldSteps,
        floors: oldFloors,
        height: oldHeight,

        upSteps: Number(record.upSteps ?? oldSteps),
        downSteps: Number(record.downSteps) || 0,

        upFloors: Number(record.upFloors ?? oldFloors),
        downFloors: Number(record.downFloors) || 0,

        upHeight: Number(record.upHeight ?? oldHeight),
        downHeight: Number(record.downHeight) || 0,

        totalSteps: Number(record.totalSteps ?? oldSteps),
        totalHeight: Number(record.totalHeight ?? oldHeight),

        upLaps: Number(record.upLaps) || 0,
        downLaps: Number(record.downLaps) || 0,

        roundTrips: Number(
          record.roundTrips ?? record.trips ?? 0
        ),

        duration: Number(record.duration) || 0,

        upDuration: Number(record.upDuration) || 0,
        downDuration: Number(record.downDuration) || 0,

        laps
      };
    });

  } catch (error) {
    console.error("기록 불러오기 오류:", error);
    return [];
  }
}

function saveRecords() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(records)
    );
  } catch (error) {
    console.error("기록 저장 오류:", error);
    showToast("저장 공간이 부족하거나 저장할 수 없습니다.");
  }
}

function sum(arr, key) {
  return arr.reduce(
    (total, record) =>
      total + (Number(record[key]) || 0),
    0
  );
}


/* =========================================================
   공통 유틸리티
   ========================================================= */

function showToast(message) {
  const toast = $("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function fmtDuration(seconds, decimals = false) {
  const safe = Math.max(0, Number(seconds) || 0);

  const totalTenths = Math.floor(safe * 10);
  const tenths = totalTenths % 10;

  const wholeSeconds = Math.floor(totalTenths / 10);
  const minutes = Math.floor(wholeSeconds / 60);
  const secs = wholeSeconds % 60;
  const hours = Math.floor(minutes / 60);

  const mm = hours > 0 ? minutes % 60 : minutes;

  if (hours > 0) {
    return `${pad(hours)}:${pad(mm)}:${pad(secs)}`;
  }

  if (decimals) {
    return `${pad(mm)}:${pad(secs)}.${tenths}`;
  }

  return `${pad(mm)}:${pad(secs)}`;
}

function fmtLongDuration(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));

  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${hours}시간 ${minutes}분 ${secs}초`;
  }

  if (minutes > 0) {
    return `${minutes}분 ${secs}초`;
  }

  return `${secs}초`;
}

function dateRecords(date) {
  return records.filter(record => record.date === date);
}


/* =========================================================
   MP3 음악 설정
   ========================================================= */

$("musicFile").addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (
    file.type !== "audio/mpeg" &&
    !file.name.toLowerCase().endsWith(".mp3")
  ) {
    showToast("MP3 파일만 사용할 수 있습니다.");
    event.target.value = "";
    return;
  }

  if (musicObjectURL) {
    URL.revokeObjectURL(musicObjectURL);
  }

  musicObjectURL = URL.createObjectURL(file);

  $("workoutAudio").src = musicObjectURL;
  $("workoutAudio").loop = $("musicRepeat").checked;

  $("workoutAudio").load();

  showToast("운동 음악을 등록했습니다.");
});

$("musicRepeat").addEventListener("change", () => {
  $("workoutAudio").loop = $("musicRepeat").checked;
});


/* =========================================================
   운동 음악 재생 및 정지
   ========================================================= */

function playWorkoutMusic() {
  const audio = $("workoutAudio");

  audio.loop = $("musicRepeat").checked;

  if (!audio.src) return;

  const playPromise = audio.play();

  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(error => {
      console.warn("음악 자동 재생 제한:", error);
      showToast("음악 재생 버튼을 눌러 음악을 시작하십시오.");
    });
  }
}

function pauseWorkoutMusic() {
  $("workoutAudio").pause();
}


/* =========================================================
   카운트다운
   ========================================================= */

function startCountdown() {
  if (workout) {
    showToast("진행 중인 운동이 있습니다.");
    return;
  }

  const seconds = Number($("countdownSeconds").value) || 3;

  $("setupPanel").hidden = true;
  $("countdownPanel").hidden = false;
  $("timerPanel").hidden = true;
  $("finalPanel").hidden = true;

  let remaining = seconds;

  $("countdownDisplay").textContent = remaining;

  // 사용자 동작 직후 음악 재생을 시도
  playWorkoutMusic();

  clearInterval(countdownInterval);

  countdownInterval = setInterval(() => {
    remaining--;

    if (remaining > 0) {
      $("countdownDisplay").textContent = remaining;
      return;
    }

    clearInterval(countdownInterval);
    countdownInterval = null;

    $("countdownPanel").hidden = true;

    beginWorkout();
  }, 1000);
}

function cancelCountdown() {
  clearInterval(countdownInterval);
  countdownInterval = null;

  pauseWorkoutMusic();

  $("countdownPanel").hidden = true;
  $("timerPanel").hidden = true;
  $("finalPanel").hidden = true;
  $("setupPanel").hidden = false;

  showToast("운동 시작을 취소했습니다.");
}

$("startWorkout").addEventListener("click", startCountdown);

$("cancelCountdown").addEventListener("click", cancelCountdown);


/* =========================================================
   운동 시작
   ========================================================= */

function beginWorkout() {
  const now = performance.now();

  workout = {
    id: Date.now(),

    startedAt: now,
    lastLapAt: now,

    pausedAt: null,
    totalPausedMs: 0,

    paused: false,

    laps: [],

    finishedDuration: 0
  };

  $("setupPanel").hidden = true;
  $("countdownPanel").hidden = true;
  $("timerPanel").hidden = false;
  $("finalPanel").hidden = true;

  $("lapList").innerHTML = "";

  $("lapButton").disabled = false;
  $("pauseWorkout").hidden = false;
  $("pauseControls").hidden = true;

  updateCustomSegmentField();
  updateTimerDisplay();
  startTimerDisplay();

  showToast("운동 측정을 시작합니다.");
}


/* =========================================================
   운동 시간 계산
   ========================================================= */

function getElapsed(now = performance.now()) {
  if (!workout) return 0;

  let elapsed =
    now -
    workout.startedAt -
    workout.totalPausedMs;

  if (workout.paused && workout.pausedAt !== null) {
    elapsed -= now - workout.pausedAt;
  }

  return Math.max(0, elapsed / 1000);
}

function getCurrentLapDuration(now = performance.now()) {
  if (!workout) return 0;

  const end = workout.paused
    ? workout.pausedAt
    : now;

  return Math.max(
    0,
    (end - workout.lastLapAt) / 1000
  );
}


/* =========================================================
   운동 구간 선택
   ========================================================= */

function getSelectedSegment() {
  const location = $("segmentLocation").value;
  const action = $("segmentAction").value;

  const customName = $("customSegmentName").value.trim();

  return {
    location: location === "기타"
      ? customName || "기타"
      : location,

    action: action === "기타"
      ? customName || "기타"
      : action,

    locationType: location,
    actionType: action
  };
}

function updateCustomSegmentField() {
  const isCustom =
    $("segmentLocation").value === "기타" ||
    $("segmentAction").value === "기타";

  $("customSegmentLabel").hidden = !isCustom;

  if (isCustom) {
    $("customSegmentName").placeholder =
      "장소 또는 동작을 직접 입력하십시오.";
  }
}

$("segmentLocation").addEventListener(
  "change",
  updateCustomSegmentField
);

$("segmentAction").addEventListener(
  "change",
  updateCustomSegmentField
);

function getSegmentLabel(segment) {
  return `${segment.location} · ${segment.action}`;
}


/* =========================================================
   스톱워치 표시
   ========================================================= */

function updateTimerDisplay() {
  if (!workout) return;

  $("timerDisplay").textContent =
    fmtDuration(getElapsed(), true);

  if (workout.paused) {
    $("currentLap").textContent = "운동 정지 중";
    return;
  }

  const segment = getSelectedSegment();

  $("currentLap").textContent =
    `${getSegmentLabel(segment)} 측정 중`;

  $("lapButton").textContent =
    "랩 기록 및 다음 구간";
}

function startTimerDisplay() {
  clearInterval(timerInterval);

  timerInterval = setInterval(() => {
    if (workout && !workout.paused) {
      updateTimerDisplay();
    }
  }, 100);
}

function stopTimerDisplay() {
  clearInterval(timerInterval);
  timerInterval = null;
}


/* =========================================================
   랩 기록
   ========================================================= */

function recordLap() {
  if (!workout || workout.paused) return;

  const now = performance.now();

  const duration = Math.max(
    0,
    (now - workout.lastLapAt) / 1000
  );

  if (duration < 0.1) {
    showToast("조금 더 운동한 후 기록하십시오.");
    return;
  }

  const segment = getSelectedSegment();

  if (
    (segment.locationType === "기타" ||
      segment.actionType === "기타") &&
    !$("customSegmentName").value.trim()
  ) {
    showToast("직접 입력할 구간명을 입력하십시오.");
    $("customSegmentName").focus();
    return;
  }

  const lap = {
    number: workout.laps.length + 1,

    location: segment.location,
    action: segment.action,

    locationType: segment.locationType,
    actionType: segment.actionType,

    duration
  };

  workout.laps.push(lap);

  workout.lastLapAt = now;

  renderLapList();
  updateTimerDisplay();

  showToast(`${getSegmentLabel(segment)} 기록 완료`);
}

$("lapButton").addEventListener("click", recordLap);


/* =========================================================
   랩 목록 출력
   ========================================================= */

function renderLapList() {
  if (!workout) return;

  const list = $("lapList");

  if (workout.laps.length === 0) {
    list.innerHTML = `
      <p class="form-note">
        아직 기록된 랩이 없습니다.
      </p>
    `;
    return;
  }

  list.innerHTML = workout.laps.map(lap => `
    <div class="lap-item">

      <span class="lap-number">
        ${lap.number}번
      </span>

      <span class="lap-direction">
        ${escapeHTML(lap.location || "기타")}
        ·
        ${escapeHTML(lap.action || "기타")}
      </span>

      <strong class="lap-time">
        ${fmtDuration(lap.duration, true)}
      </strong>

    </div>
  `).join("");
}


/* =========================================================
   운동 정지 및 재개
   ========================================================= */

$("pauseWorkout").addEventListener("click", () => {
  if (!workout || workout.paused) return;

  workout.paused = true;
  workout.pausedAt = performance.now();

  stopTimerDisplay();
  pauseWorkoutMusic();

  $("lapButton").disabled = true;
  $("pauseWorkout").hidden = true;
  $("pauseControls").hidden = false;

  $("currentLap").textContent = "운동 정지 중";

  showToast("운동을 일시정지했습니다.");
});

$("resumeWorkout").addEventListener("click", () => {
  if (!workout || !workout.paused) return;

  const now = performance.now();

  const pauseDuration = now - workout.pausedAt;

  workout.totalPausedMs += pauseDuration;

  // 일시정지 시간은 구간 시간에 포함하지 않음
  workout.lastLapAt += pauseDuration;

  workout.pausedAt = null;
  workout.paused = false;

  $("lapButton").disabled = false;
  $("pauseControls").hidden = true;
  $("pauseWorkout").hidden = false;

  playWorkoutMusic();

  updateTimerDisplay();
  startTimerDisplay();

  showToast("운동을 재개했습니다.");
});


/* =========================================================
   운동 마감
   ========================================================= */

$("finishWorkout").addEventListener("click", () => {
  if (!workout || !workout.paused) return;

  const remaining = getCurrentLapDuration();

  // 마지막으로 기록하지 않은 구간도 저장할 수 있도록 추가
  if (remaining >= 0.1) {
    const segment = getSelectedSegment();

    if (
      (segment.locationType === "기타" ||
        segment.actionType === "기타") &&
      !$("customSegmentName").value.trim()
    ) {
      showToast("직접 입력할 구간명을 입력하십시오.");
      $("customSegmentName").focus();
      return;
    }

    workout.laps.push({
      number: workout.laps.length + 1,

      location: segment.location,
      action: segment.action,

      locationType: segment.locationType,
      actionType: segment.actionType,

      duration: remaining
    });
  }

  workout.finishedDuration = getElapsed();

  stopTimerDisplay();
  pauseWorkoutMusic();

  renderLapList();
  updateFinalPreview();

  $("timerPanel").hidden = true;
  $("finalPanel").hidden = false;

  $("activityDate").value = localISO(new Date());

  showToast("운동 측정이 완료되었습니다.");
});


/* =========================================================
   구간 유형별 통계 계산
   ========================================================= */

function calculateWorkout() {
  if (!workout) return null;

  const start = Number($("startFloor").value);
  const end = Number($("endFloor").value);

  const floorDistance = Math.abs(end - start);

  const stepsPerFloor = Number($("stepsPerFloor").value);
  const heightPerFloor = Number($("heightPerFloor").value);

  const valid =
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    start !== end &&
    floorDistance > 0 &&
    stepsPerFloor > 0 &&
    heightPerFloor > 0;

  if (!valid) return null;

  const laps = workout.laps.map(lap => ({ ...lap }));

  const upLaps = laps.filter(
    lap => lap.action === "상승"
  );

  const downLaps = laps.filter(
    lap => lap.action === "하강"
  );

  const upDuration = upLaps.reduce(
    (total, lap) => total + lap.duration,
    0
  );

  const downDuration = downLaps.reduce(
    (total, lap) => total + lap.duration,
    0
  );

  const upFloors = floorDistance * upLaps.length;
  const downFloors = floorDistance * downLaps.length;

  const upSteps = upFloors * stepsPerFloor;
  const downSteps = downFloors * stepsPerFloor;

  const upHeight = upFloors * heightPerFloor;
  const downHeight = downFloors * heightPerFloor;

  const totalSteps = upSteps + downSteps;
  const totalHeight = upHeight + downHeight;

  const duration = workout.finishedDuration;

  const otherDuration = Math.max(
    0,
    duration - upDuration - downDuration
  );

  const avgSpeed = duration > 0
    ? totalSteps / (duration / 60)
    : 0;

  const upSpeed = upDuration > 0
    ? upSteps / (upDuration / 60)
    : 0;

  const downSpeed = downDuration > 0
    ? downSteps / (downDuration / 60)
    : 0;

  const roundTrips = Math.min(
    upLaps.length,
    downLaps.length
  );

  const upPace = upLaps.length
    ? upDuration / upLaps.length
    : 0;

  const downPace = downLaps.length
    ? downDuration / downLaps.length
    : 0;

  const actionSummary = {};

  laps.forEach(lap => {
    const key = lap.action || "기타";

    if (!actionSummary[key]) {
      actionSummary[key] = {
        count: 0,
        duration: 0
      };
    }

    actionSummary[key].count++;
    actionSummary[key].duration += lap.duration;
  });

  return {
    start,
    end,

    floorDistance,
    stepsPerFloor,
    heightPerFloor,

    upLaps: upLaps.length,
    downLaps: downLaps.length,
    roundTrips,

    upFloors,
    downFloors,

    upSteps,
    downSteps,
    totalSteps,

    upHeight,
    downHeight,
    totalHeight,

    duration,
    upDuration,
    downDuration,
    otherDuration,

    avgSpeed,
    upSpeed,
    downSpeed,

    upPace,
    downPace,

    laps,
    actionSummary
  };
}


/* =========================================================
   최종 통계 미리보기
   ========================================================= */

function updateFinalPreview() {
  const result = calculateWorkout();

  if (!result) {
    $("finalStats").innerHTML = `
      <p class="form-note">
        시작층, 종료층, 층간 높이 및 계단 수를 확인하십시오.
      </p>
    `;
    return;
  }

  const stats = [
    ["총 운동시간", fmtDuration(result.duration, true)],

    ["전체 구간 수", `${result.laps.length}개`],

    ["상승 구간", `${result.upLaps}회`],
    ["하강 구간", `${result.downLaps}회`],

    ["상승 페이스", result.upLaps
      ? `${fmtDuration(result.upPace)}/회`
      : "-"],

    ["하강 페이스", result.downLaps
      ? `${fmtDuration(result.downPace)}/회`
      : "-"],

    ["상승 층수", `${result.upFloors}층`],
    ["하강 층수", `${result.downFloors}층`],

    ["상승 계단 수", `${result.upSteps.toLocaleString()}개`],
    ["하강 계단 수", `${result.downSteps.toLocaleString()}개`],

    ["총 이동 계단 수", `${result.totalSteps.toLocaleString()}개`],

    ["상승 높이", `${result.upHeight.toFixed(1)}m`],
    ["하강 높이", `${result.downHeight.toFixed(1)}m`],

    ["평균 이동 속도", `${result.avgSpeed.toFixed(1)}계단/분`],

    ["상승 이동 속도", `${result.upSpeed.toFixed(1)}계단/분`],
    ["하강 이동 속도", `${result.downSpeed.toFixed(1)}계단/분`]
  ];

  const summaryHTML = Object.entries(
    result.actionSummary
  ).map(([action, value]) => `
    <div class="final-stat">
      <span>${escapeHTML(action)} 구간</span>
      <strong>
        ${value.count}회 · ${fmtDuration(value.duration, true)}
      </strong>
    </div>
  `).join("");

  $("finalStats").innerHTML = `
    ${stats.map(([label, value]) => `
      <div class="final-stat">
        <span>${label}</span>
        <strong>${value}</strong>
      </div>
    `).join("")}

    <div class="final-stat">
      <span>동작별 기록</span>
      <strong>${Object.keys(result.actionSummary).length}종류</strong>
    </div>

    ${summaryHTML}
  `;
}

[
  "startFloor",
  "endFloor",
  "heightPerFloor",
  "stepsPerFloor"
].forEach(id => {
  $(id).addEventListener("input", updateFinalPreview);
});


/* =========================================================
   최종 설정 취소
   ========================================================= */

$("cancelFinal").addEventListener("click", () => {
  if (!workout) return;

  $("finalPanel").hidden = true;
  $("timerPanel").hidden = false;

  workout.paused = true;
  workout.pausedAt = performance.now();

  $("lapButton").disabled = true;
  $("pauseWorkout").hidden = true;
  $("pauseControls").hidden = false;

  showToast("측정 결과 입력을 취소했습니다.");
});


/* =========================================================
   운동 기록 저장
   ========================================================= */

$("saveWorkout").addEventListener("click", () => {
  if (!workout) return;

  const result = calculateWorkout();

  if (!result) {
    showToast("운동 구간과 층별 설정을 확인하십시오.");
    return;
  }

  if (result.laps.length === 0) {
    showToast("기록된 운동 구간이 없습니다.");
    return;
  }

  const date = $("activityDate").value;

  if (!date) {
    showToast("운동 날짜를 선택하십시오.");
    return;
  }

  const record = {
    id: Date.now(),

    date,

    start: result.start,
    end: result.end,

    stepsPerFloor: result.stepsPerFloor,
    heightPerFloor: result.heightPerFloor,

    // 기존 버전 호환용 필드
    steps: result.upSteps,
    floors: result.upFloors,
    height: result.upHeight,

    // 상승·하강 기록
    upSteps: result.upSteps,
    downSteps: result.downSteps,
    totalSteps: result.totalSteps,

    upFloors: result.upFloors,
    downFloors: result.downFloors,

    upHeight: result.upHeight,
    downHeight: result.downHeight,
    totalHeight: result.totalHeight,

    upLaps: result.upLaps,
    downLaps: result.downLaps,
    roundTrips: result.roundTrips,

    duration: result.duration,

    upDuration: result.upDuration,
    downDuration: result.downDuration,

    avgSpeed: result.avgSpeed,
    upSpeed: result.upSpeed,
    downSpeed: result.downSpeed,

    upPace: result.upPace,
    downPace: result.downPace,

    // 새 구간별 기록
    laps: result.laps,

    // 기존 첫 방향 필드 호환
    firstDirection: null,

    intensity: $("intensity").value,
    memo: $("memo").value.trim()
  };

  records.push(record);

  records.sort((a, b) =>
    a.date.localeCompare(b.date) || a.id - b.id
  );

  saveRecords();

  resetWorkout();
  renderAll();

  showToast("운동 기록을 저장했습니다.");
});


/* =========================================================
   운동 상태 초기화
   ========================================================= */

function resetWorkout() {
  stopTimerDisplay();
  clearInterval(countdownInterval);

  workout = null;

  pauseWorkoutMusic();

  $("setupPanel").hidden = false;
  $("countdownPanel").hidden = true;
  $("timerPanel").hidden = true;
  $("finalPanel").hidden = true;

  $("pauseControls").hidden = true;

  $("lapButton").disabled = false;
  $("pauseWorkout").hidden = false;

  $("memo").value = "";

  $("lapList").innerHTML = "";

  $("timerDisplay").textContent = "00:00.0";
  $("currentLap").textContent = "운동 대기";
}


/* =========================================================
   연속 운동일 계산
   ========================================================= */

function streakInfo() {
  const days = [
    ...new Set(records.map(record => record.date))
  ].sort();

  if (!days.length) {
    return { current: 0, best: 0 };
  }

  let best = 0;
  let run = 0;
  let previous = null;

  for (const day of days) {
    const date = new Date(day + "T12:00:00");

    if (
      previous &&
      (date - previous) / 86400000 === 1
    ) {
      run++;
    } else {
      run = 1;
    }

    best = Math.max(best, run);
    previous = date;
  }

  let current = 0;

  let cursor = new Date();
  cursor.setHours(12, 0, 0, 0);

  const today = localISO(cursor);

  const yesterday = new Date(cursor);
  yesterday.setDate(yesterday.getDate() - 1);

  if (
    !days.includes(today) &&
    !days.includes(localISO(yesterday))
  ) {
    return { current: 0, best };
  }

  if (!days.includes(today)) {
    cursor = yesterday;
  }

  while (days.includes(localISO(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { current, best };
}


/* =========================================================
   홈 화면
   ========================================================= */

function renderHome() {
  const totalHeight = sum(records, "upHeight");
  const totalFloors = sum(records, "upFloors");

  $("totalHeight").textContent =
    Math.round(totalHeight).toLocaleString("ko-KR");

  $("totalFloors").textContent =
    String(totalFloors);

  const streak = streakInfo();

  $("currentStreak").textContent = streak.current;
  $("bestStreak").textContent = streak.best;

  const today = dateRecords(localISO(new Date()));

  $("todaySteps").textContent =
    String(sum(today, "upSteps"));
}


/* =========================================================
   운동 기록 화면
   ========================================================= */

function renderRecords() {
  const month = $("recordMonth").value ||
    localISO(new Date()).slice(0, 7);

  const list = records
    .filter(record => record.date.startsWith(month))
    .sort((a, b) =>
      b.date.localeCompare(a.date) || b.id - a.id
    );

  $("recordList").innerHTML = list.map(record => {
    const upSteps =
      Number(record.upSteps ?? record.steps) || 0;

    const downSteps =
      Number(record.downSteps) || 0;

    const totalSteps =
      Number(record.totalSteps ?? upSteps + downSteps);

    const upHeight =
      Number(record.upHeight ?? record.height) || 0;

    const laps = Array.isArray(record.laps)
      ? record.laps
      : [];

    const lapHTML = laps.length
      ? `
        <div class="record-laps">
          <strong>구간별 기록</strong>
          ${laps.map(lap => `
            <div class="lap-item">
              <span>${lap.number}번</span>
              <span>
                ${escapeHTML(lap.location || (lap.direction === "up" ? "상승" : "하강"))}
                ${lap.action ? " · " + escapeHTML(lap.action) : ""}
              </span>
              <strong>${fmtDuration(lap.duration, true)}</strong>
            </div>
          `).join("")}
        </div>
      `
      : "";

    return `
      <article class="record-item">

        <div class="record-top">

          <span class="record-date">
            ${escapeHTML(record.date)}
            · ${escapeHTML(record.intensity || "보통")}
          </span>

          <div class="record-actions">
            <button data-edit="${record.id}">
              메모 수정
            </button>

            <button data-delete="${record.id}">
              삭제
            </button>
          </div>

        </div>

        <div class="record-stats">

          <div>
            <span>상승 계단</span>
            <strong>${upSteps.toLocaleString()}개</strong>
          </div>

          <div>
            <span>하강 계단</span>
            <strong>${downSteps.toLocaleString()}개</strong>
          </div>

          <div>
            <span>총 이동 계단</span>
            <strong>${totalSteps.toLocaleString()}개</strong>
          </div>

          <div>
            <span>상승 높이</span>
            <strong>${upHeight.toFixed(1)}m</strong>
          </div>

          <div>
            <span>왕복 횟수</span>
            <strong>${Number(record.roundTrips) || 0}회</strong>
          </div>

          <div>
            <span>운동 시간</span>
            <strong>${fmtLongDuration(record.duration)}</strong>
          </div>

        </div>

        ${lapHTML}

        <p class="record-memo">
          ${escapeHTML(record.memo || "메모 없음")}
        </p>

      </article>
    `;
  }).join("");

  $("emptyRecords").style.display =
    list.length ? "none" : "block";

  $("recordList").querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("이 기록을 삭제할까요?")) return;

      records = records.filter(record =>
        String(record.id) !== button.dataset.delete
      );

      saveRecords();
      renderAll();

      showToast("기록을 삭제했습니다.");
    });
  });

  $("recordList").querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      editRecord(Number(button.dataset.edit));
    });
  });
}


/* =========================================================
   기록 메모 수정
   ========================================================= */

function editRecord(id) {
  const record = records.find(
    item => Number(item.id) === id
  );

  if (!record) return;

  const memo = prompt(
    "메모를 수정하십시오.",
    record.memo || ""
  );

  if (memo === null) return;

  record.memo = memo.trim();

  saveRecords();
  renderAll();

  showToast("메모를 수정했습니다.");
}


/* =========================================================
   월별 통계
   ========================================================= */

function monthRecords(year, month) {
  return records.filter(record => {
    const date = new Date(record.date + "T12:00:00");

    return (
      date.getFullYear() === year &&
      date.getMonth() === month
    );
  });
}


/* =========================================================
   통계 화면
   ========================================================= */

function renderStats() {
  const year = statsDate.getFullYear();
  const month = statsDate.getMonth();

  const monthList = monthRecords(year, month);

  const daysInMonth = new Date(
    year,
    month + 1,
    0
  ).getDate();

  $("statsMonth").textContent =
    `${year}년 ${pad(month + 1)}월`;

  const total = sum(monthList, "upSteps");

  const activeDays = new Set(
    monthList.map(record => record.date)
  ).size;

  $("monthTotal").textContent =
    total.toLocaleString("ko-KR");

  $("dailyAverage").textContent =
    (activeDays ? total / activeDays : 0).toFixed(1);

  const daily = {};

  monthList.forEach(record => {
    daily[record.date] =
      (daily[record.date] || 0) +
      (Number(record.upSteps ?? record.steps) || 0);
  });

  $("monthMax").textContent =
    Math.max(0, ...Object.values(daily))
      .toLocaleString("ko-KR");

  $("allTotal").textContent =
    sum(records, "upSteps").toLocaleString("ko-KR");


  /* 활동 요약 잔디 */

  const firstDay = new Date(year, month, 1).getDay();

  let cells = "";

  for (let i = 0; i < firstDay; i++) {
    cells += '<div class="heat-cell blank"></div>';
  }

  const values = Object.values(daily);
  const max = Math.max(1, ...values);

  for (let day = 1; day <= daysInMonth; day++) {
    const key =
      `${year}-${pad(month + 1)}-${pad(day)}`;

    const value = daily[key] || 0;

    const level = value === 0
      ? 0
      : Math.min(4, Math.ceil(value / max * 4));

    cells += `
      <div
        class="heat-cell ${level ? "level" + level : ""}"
        title="${day}일: ${value.toLocaleString()}계단"
      ></div>
    `;
  }

  $("heatmap").innerHTML = cells;


  /* 요일별 평균 */

  const weekdayNames = [
    "일", "월", "화", "수", "목", "금", "토"
  ];

  const totals = Array(7).fill(0);
  const counts = Array(7).fill(0);

  monthList.forEach(record => {
    const weekday = new Date(
      record.date + "T12:00:00"
    ).getDay();

    totals[weekday] +=
      Number(record.upSteps ?? record.steps) || 0;

    counts[weekday]++;
  });

  const averages = totals.map((value, index) =>
    counts[index] ? value / counts[index] : 0
  );

  const maxAverage = Math.max(1, ...averages);

  $("weekdayChart").innerHTML =
    weekdayNames.map((weekday, index) => `
      <div class="weekday-row">

        <b>${weekday}</b>

        <div class="weekday-track">
          <div
            class="weekday-fill"
            style="width:${averages[index] / maxAverage * 100}%"
          ></div>
        </div>

        <span class="weekday-value">
          ${averages[index].toFixed(0)}개
        </span>

      </div>
    `).join("");


  /* 누적 현황 */

  $("statsHeight").textContent =
    sum(records, "upHeight").toFixed(1) + "m";

  $("statsFloors").textContent =
    sum(records, "upFloors") + "층";

  $("statsDuration").textContent =
    fmtLongDuration(sum(records, "duration"));
}


/* =========================================================
   전체 화면 갱신
   ========================================================= */

function renderAll() {
  renderHome();
  renderRecords();
  renderStats();
}


/* =========================================================
   탭 전환
   ========================================================= */

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    document.querySelectorAll(".page").forEach(page => {
      page.classList.toggle(
        "active",
        page.id === button.dataset.tab
      );
    });

    if (button.dataset.tab === "stats") {
      renderStats();
    }
  });
});


/* =========================================================
   날짜 및 월 이동
   ========================================================= */

$("activityDate").value = localISO(new Date());

$("todayDate").textContent =
  new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short"
  }).format(new Date());

$("recordMonth").value =
  localISO(new Date()).slice(0, 7);

$("recordMonth").addEventListener(
  "change",
  renderRecords
);

$("prevMonth").addEventListener("click", () => {
  statsDate.setMonth(statsDate.getMonth() - 1);
  renderStats();
});

$("nextMonth").addEventListener("click", () => {
  statsDate.setMonth(statsDate.getMonth() + 1);
  renderStats();
});


/* =========================================================
   JSON 데이터 내보내기
   ========================================================= */

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob(
    ["\ufeff" + JSON.stringify(records, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = "stair-training-records.json";

  anchor.click();

  URL.revokeObjectURL(url);
});


/* =========================================================
   서비스 워커 등록
   ========================================================= */

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  navigator.serviceWorker
    .register("./service-worker.js")
    .catch(error => {
      console.error("서비스 워커 등록 실패:", error);
    });
}


/* =========================================================
   초기화
   ========================================================= */

$("workoutAudio").loop = $("musicRepeat").checked;

updateCustomSegmentField();

renderAll();
