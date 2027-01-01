// Timers of a hidden tab are slowed to once a minute; a worker's are not,
// so new orders still ring while the dashboard is in the background.
let timer = null;

self.onmessage = (event) => {
  clearInterval(timer);
  timer = setInterval(() => self.postMessage("tick"), event.data);
};
