import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const BASE = process.env.EXPO_BASE_URL ?? '';

export default function Html({ children }: PropsWithChildren) {
  // Expo hands over its scripts and styles here. Without them the app never starts.
  const { htmlAttributes, headNodes, bodyAttributes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>The Maine Fitness App</title>
        <meta name="description" content="A fast, private workout logger. Everything stays on your phone." />
        <meta name="theme-color" content="#0b0c0d" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Maine Fitness" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href={`${BASE}/icons/apple-touch-icon.png`} />
        <link rel="icon" type="image/png" href={`${BASE}/icons/icon-192.png`} />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html:
              'html,body{background:#0b0c0d}html[data-look=light],html[data-look=light] body{background:#f2f3f0}body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}:focus-visible{outline:2px solid #ff6b66!important;outline-offset:2px}',
          }}
        />
        {/* Runs before anything is drawn. The rest of the app loads after it. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('workout-logger-look')==='light'){document.documentElement.dataset.look='light';document.documentElement.style.colorScheme='light';document.querySelector('meta[name=theme-color]').content='#f2f3f0'}}catch(e){}",
          }}
        />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        <noscript>
          <p style={{ color: '#f3f5f1', font: '16px sans-serif', padding: 24 }}>This app needs JavaScript turned on.</p>
        </noscript>
        {bodyNodes}
      </body>
    </html>
  );
}
