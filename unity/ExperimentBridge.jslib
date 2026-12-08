// Place in Assets/Plugins/WebGL/ExperimentBridge.jslib
mergeInto(LibraryManager.library, {
  ExperimentRedirect: function (urlPtr) {
    var url = UTF8ToString(urlPtr);
    window.location.href = url;
  }
});
