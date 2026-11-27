/* Separate scope /assets/appcore-push/; never intercept app navigation or PWA caching. */
importScripts('./config.js');
if(self.APPCORE_WEB_PUSH){
 importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
 firebase.initializeApp(self.APPCORE_WEB_PUSH.firebase);
 firebase.messaging(); // Notification payload is displayed by Firebase in background.
}
