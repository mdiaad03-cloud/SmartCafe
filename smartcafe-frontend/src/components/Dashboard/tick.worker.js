// Timers of a hidden tab are slowed to once a minute; a worker's are not,
// so new orders still ring while the dashboard is in the background.
// The worker's name is the interval in milliseconds, so it needs no message handler.
setInterval(() => self.postMessage("tick"), Number(self.name));
