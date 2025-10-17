// goja 환경을 위한 폴리필
if (typeof queueMicrotask === 'undefined') {
  var queueMicrotask = function(callback) {
    if (typeof Promise !== 'undefined') {
      Promise.resolve().then(callback).catch(function(err) {
        setTimeout(function() { throw err; }, 0);
      });
    } else {
      setTimeout(callback, 0);
    }
  };
}

