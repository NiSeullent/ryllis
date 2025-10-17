// goja 환경을 위한 폴리필 (ECMAScript 5.1 호환)

// 전역 객체 폴리필
if (typeof globalThis === 'undefined') {
  var globalThis = (function() {
    if (typeof global !== 'undefined') return global;
    if (typeof window !== 'undefined') return window;
    if (typeof self !== 'undefined') return self;
    return this;
  })();
}

if (typeof self === 'undefined') {
  var self = globalThis;
}

if (typeof window === 'undefined') {
  var window = globalThis;
}

// queueMicrotask 폴리필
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

// MessageChannel 폴리필 (React 19 Scheduler용)
// goja의 ECMAScript 5.1 호환성을 고려한 구현
if (typeof MessageChannel === 'undefined') {
  var MessageChannel = (function() {
    function Channel() {
      var _this = this;
      var onmessageHandler = null;
      
      this.port1 = {
        postMessage: function(data) {
          setTimeout(function() {
            if (onmessageHandler) {
              onmessageHandler.call(_this.port2, { data: data });
            }
          }, 0);
        }
      };
      
      this.port2 = {
        onmessage: null
      };
      
      // port2의 onmessage setter/getter
      Object.defineProperty(this.port2, 'onmessage', {
        get: function() {
          return onmessageHandler;
        },
        set: function(handler) {
          onmessageHandler = handler;
        },
        enumerable: true,
        configurable: true
      });
    }
    
    return Channel;
  })();
}
  
  