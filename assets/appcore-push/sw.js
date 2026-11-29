/* Separate scope /assets/appcore-push/; never intercept app navigation or PWA caching. */
// Only handle the explicitly marked foreground notifications created by our own client.
self.addEventListener('notificationclick',event=>{
 if(event.notification?.data?.tablohLocalPush!==true)return;
 event.stopImmediatePropagation();event.notification.close();
 const target=self.location.origin+'/#/settings/notifications';
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=windows.find(c=>{const u=new URL(c.url);return u.origin===self.location.origin&&['/','/index.html'].includes(u.pathname)});
  if(existing){await existing.navigate(target);return existing.focus()}
  return self.clients.openWindow(target);
 })());
});
importScripts('./config.js');
if(self.APPCORE_WEB_PUSH){
 importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
 firebase.initializeApp(self.APPCORE_WEB_PUSH.firebase);
 firebase.messaging(); // Notification payload is displayed by Firebase in background.
}
