const timeDisplay = document.querySelector('#timeDisplay');
const statusText = document.querySelector('#status');
const hintText = document.querySelector('#hint');
const toggleButton = document.querySelector('#toggleButton');
const toggleLabel = document.querySelector('#toggleLabel');
const resetButton = document.querySelector('#resetButton');
const addButton = document.querySelector('#addButton');
const soundButton = document.querySelector('#soundButton');
const progressBar = document.querySelector('#progressBar');
const totalTimeText = document.querySelector('#totalTime');
const toast = document.querySelector('#toast');
const inputs = {
  hours: document.querySelector('#hoursInput'),
  minutes: document.querySelector('#minutesInput'),
  seconds: document.querySelector('#secondsInput')
};
const presetButtons = [...document.querySelectorAll('.presets button')];

const circumference = 2 * Math.PI * 137;
let totalSeconds = 25 * 60;
let remainingSeconds = totalSeconds;
let endTime = null;
let timerId = null;
let soundEnabled = true;
let audioContext = null;

progressBar.style.strokeDasharray = circumference;

function clamp(value, min, max) {
  return Math.min(Math.max(Number(value) || 0, min), max);
}

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return hours > 0
    ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTotal(seconds) {
  if (seconds < 60) return `${seconds} sec`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

function updateView() {
  timeDisplay.textContent = formatTime(remainingSeconds);
  totalTimeText.textContent = formatTotal(totalSeconds);
  const progress = totalSeconds ? remainingSeconds / totalSeconds : 0;
  progressBar.style.strokeDashoffset = circumference * (1 - progress);
  document.title = timerId ? `${formatTime(remainingSeconds)} · Focus Timer` : 'Focus Timer';
}

function syncFromInputs() {
  inputs.hours.value = clamp(inputs.hours.value, 0, 23);
  inputs.minutes.value = clamp(inputs.minutes.value, 0, 59);
  inputs.seconds.value = clamp(inputs.seconds.value, 0, 59);
  totalSeconds = Number(inputs.hours.value) * 3600 + Number(inputs.minutes.value) * 60 + Number(inputs.seconds.value);
  remainingSeconds = totalSeconds;
  presetButtons.forEach(button => button.classList.toggle('active', totalSeconds === Number(button.dataset.minutes) * 60));
  updateView();
}

function syncInputs() {
  inputs.hours.value = Math.floor(totalSeconds / 3600);
  inputs.minutes.value = Math.floor((totalSeconds % 3600) / 60);
  inputs.seconds.value = totalSeconds % 60;
}

function setRunning(running) {
  toggleButton.classList.toggle('running', running);
  toggleLabel.textContent = running ? 'PAUSE' : 'START';
  statusText.textContent = running ? 'FOCUSING' : 'PAUSED';
  hintText.textContent = running ? 'Focus on what matters now' : 'Resume whenever you are ready';
  Object.values(inputs).forEach(input => input.disabled = running);
  presetButtons.forEach(button => button.disabled = running);
}

function startTimer() {
  if (remainingSeconds <= 0) {
    if (totalSeconds <= 0) return;
    remainingSeconds = totalSeconds;
  }
  endTime = Date.now() + remainingSeconds * 1000;
  setRunning(true);
  timerId = window.setInterval(tick, 250);
  tick();
}

function pauseTimer() {
  clearInterval(timerId);
  timerId = null;
  if (endTime) remainingSeconds = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
  endTime = null;
  setRunning(false);
  updateView();
}

function tick() {
  remainingSeconds = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
  updateView();
  if (remainingSeconds === 0) finishTimer();
}

function finishTimer() {
  clearInterval(timerId);
  timerId = null;
  endTime = null;
  setRunning(false);
  statusText.textContent = 'COMPLETE';
  hintText.textContent = 'Nice work!';
  toggleLabel.textContent = 'AGAIN';
  Object.values(inputs).forEach(input => input.disabled = false);
  presetButtons.forEach(button => button.disabled = false);
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
  if (soundEnabled) playCompletionSound();
  updateView();
}

function resetTimer() {
  clearInterval(timerId);
  timerId = null;
  endTime = null;
  remainingSeconds = totalSeconds;
  toggleButton.classList.remove('running');
  toggleLabel.textContent = 'START';
  statusText.textContent = 'READY';
  hintText.textContent = 'Choose your focus time';
  Object.values(inputs).forEach(input => input.disabled = false);
  presetButtons.forEach(button => button.disabled = false);
  updateView();
}

function addMinute() {
  remainingSeconds += 60;
  totalSeconds += 60;
  if (timerId) endTime += 60 * 1000;
  syncInputs();
  presetButtons.forEach(button => button.classList.remove('active'));
  updateView();
}

function playCompletionSound() {
  audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
  const now = audioContext.currentTime;
  [0, 0.18, 0.36].forEach((delay, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = index === 2 ? 880 : 660;
    gain.gain.setValueAtTime(0, now + delay);
    gain.gain.linearRampToValueAtTime(0.18, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.15);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now + delay);
    oscillator.stop(now + delay + 0.16);
  });
}

toggleButton.addEventListener('click', () => timerId ? pauseTimer() : startTimer());
resetButton.addEventListener('click', resetTimer);
addButton.addEventListener('click', addMinute);

Object.values(inputs).forEach(input => {
  input.addEventListener('input', () => {
    if (!timerId) syncFromInputs();
  });
  input.addEventListener('blur', syncFromInputs);
});

presetButtons.forEach(button => {
  button.addEventListener('click', () => {
    totalSeconds = Number(button.dataset.minutes) * 60;
    remainingSeconds = totalSeconds;
    syncInputs();
    presetButtons.forEach(item => item.classList.toggle('active', item === button));
    statusText.textContent = 'READY';
    hintText.textContent = 'Choose your focus time';
    toggleLabel.textContent = 'START';
    updateView();
  });
});

soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.classList.toggle('muted', !soundEnabled);
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.setAttribute('aria-label', soundEnabled ? 'Mute notification sound' : 'Enable notification sound');
});

document.addEventListener('keydown', event => {
  if (event.code === 'Space' && document.activeElement.tagName !== 'INPUT') {
    event.preventDefault();
    timerId ? pauseTimer() : startTimer();
  }
});

updateView();
