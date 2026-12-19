/* User-opened Drive Mode entry point shared by the optional widget and the dock. */
(function(root){
 'use strict';
 const path='index.html?mode=drive';
 function canOpen(doc){return !!doc&&!doc.hidden&&doc.body?.dataset.runtime==='autohome'&&!doc.body.hasAttribute('data-theme-board-editing');}
 function open(){
  if(!canOpen(root.document))return false;
  root.location.assign(path);return true;
 }
 function mount(node){
  if(!node||node.firstChild)return;
  const doc=node.ownerDocument,a=doc.createElement('a'),image=doc.createElement('img');
  a.href=path;a.className='drive-mode-widget-link';
  a.setAttribute('aria-label',doc.documentElement.lang.startsWith('ar')?'افتح وضع القيادة':'Open Drive Mode');
  a.addEventListener('click',event=>{if(!canOpen(doc))event.preventDefault();});
  image.src='../assets/studio/drive-mode.png';image.alt='';image.draggable=false;
  a.append(image);node.append(a);
 }
 root.TablohDriveModeWidget=Object.freeze({open,mount});
})(globalThis);
