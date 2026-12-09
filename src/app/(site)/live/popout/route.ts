/**
 * The player inside the mini player's pop-out window (Chrome and Edge on computers). The window
 * itself has no web address, and YouTube refuses to play an embedded video for a page without
 * one, so the window loads this page of the site, which holds the YouTube player. It plays with
 * sound when the browser allows it and muted otherwise.
 */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

export function GET(request: Request) {
  const videoId = new URL(request.url).searchParams.get('v') ?? ''
  if (!VIDEO_ID.test(videoId)) return new Response('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } })

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>RBAC News Live</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#player,iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body>
<div id="player"></div>
<script>
window.onYouTubeIframeAPIReady = function () {
  var player = new YT.Player('player', {
    videoId: '${videoId}',
    host: 'https://www.youtube-nocookie.com',
    width: '100%',
    height: '100%',
    playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: function () {
        player.playVideo()
        setTimeout(function () {
          var state = player.getPlayerState()
          if (state !== 1 && state !== 3) { player.mute(); player.playVideo() }
        }, 1500)
      }
    }
  })
}
</script>
<script src="https://www.youtube.com/iframe_api" async></script>
</body>
</html>`
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=300' },
  })
}
