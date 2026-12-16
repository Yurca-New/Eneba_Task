<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#4618ac">
    <title>KeyArcade · Digital game keys</title>
    <link rel="icon" href="/mark.svg">
    @viteReactRefresh
    @vite('resources/js/app.tsx')
</head>
<body>
    <div id="root"></div>
</body>
</html>
