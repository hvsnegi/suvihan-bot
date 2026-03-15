self.addEventListener('install', (e) => {

    console.log('[Service Worker] Installed');

});



self.addEventListener('fetch', (e) => {

    // Required by Chrome to trigger the prompt

});
