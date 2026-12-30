# Anudeep Sai Raj, portfolio

The page opens with you asking Skydive to show your live projects. A blank sheet is then sketched, built and launched as
each of them, while Skydive's pointer works the buttons. Further down, Skydive points out what to try in each section, and
visitors can ask it things. Below that, one 3D surface of about 30,000 blocks sits behind the page and rebuilds itself
into each section: your portrait, and a working model of every project. Built with Next.js, React, TypeScript and three.js.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:3000. To check the finished version, run `npm run build` and `npm start`.

## Change what it says

Your intro, projects, jobs, skills and links are in `src/content/site.ts`. Section headings are in `src/app/page.tsx`, and
the headings and hints that belong to a demo are in its file in `src/components`.

- **Résumé:** replace `public/resume.pdf`. To hide the download buttons, set `resume` to `null`.
- **What Skydive says:** its request, its line for each section and its answers are in `src/content/guide.ts`.
- **New job:** add an entry to `roles`, then give its `id` a place, height and colour in `ERA_LOOK` in
  `src/field/scenes.ts`. The timeline works out each bar's length from the dates.
- **Highlighting:** put `==two equals signs==` around words in `src/content/site.ts` and a gold highlighter slides over them.
- **Photo:** replace `public/face.webp`. Use a cut-out with a transparent background.
- **Products in the opening:** each one is a picture in `public/pages` with its pieces in place, and a list in
  `src/content/pages.ts` of where every piece sits. They are cut from the live sites as they looked on 29 December 2026, so
  redo them if a site changes a lot.
- **Colours:** each section's light blue is in `src/field/moods.ts`. Text and button colours are at the
  top of `src/app/globals.css`. The three wall colours of each shape are the `pigments` in `src/field/scenes.ts`.

## How it fits together

- `src/field/engine.ts` moves the blocks and the camera, and keeps shapes off the text.
- `src/field/scenes.ts` draws each section's shape.
- `src/field/shaders.ts` colours and lights the blocks.
- `src/components/Maker.tsx` is the sheet in the opening, `Skydive.tsx` draws Skydive, and `Guide.tsx`
  is Skydive in the rest of the page. It is a script, not a live model, and isn't made by OpenAI.
- `src/components` holds the parts of the page you can press or type in.

The page still works without JavaScript and with reduced motion turned on. Where WebGL is missing, broken or taken away,
`src/field/plain.ts` draws the same blocks on an ordinary canvas, so the pictures and animations still play.

## Put it online

It is a plain Next.js site, so Vercel or any host that runs Next.js will do. On Vercel, link previews find their picture by
themselves. Anywhere else, set `NEXT_PUBLIC_SITE_URL` to the site's address, such as `https://example.com`.
