# Knowledge Centre: guides and videos

`guides/` holds the how-to guides. `load-guides.mjs` puts them into the app as
**drafts**. A person reads each draft in the app and presses Publish.

When a feature changes, change its guide here in the same pull request, and then in the app. The
rule is in [CLAUDE.md](../../CLAUDE.md). The loader never changes a guide that is already there.

## Load the guides

1. Put the pictures in one folder. The `picture` names in `guides/*.json` say which ones.
   Pictures stay out of this repository: it is public.
2. Sign in as a person with the right "Write knowledge guides". The sign-in comes from the
   environment, so it is not in the shell history:

   ```bash
   read -r KNOWLEDGE_IDENTIFIER && read -rs KNOWLEDGE_PASSWORD
   export KNOWLEDGE_IDENTIFIER KNOWLEDGE_PASSWORD
   node tooling/knowledge/load-guides.mjs --api http://localhost:4300/v1 --pictures <folder>
   ```

A second run adds nothing: a guide with the same title is left alone. If a picture is
missing, nothing is sent. Loading on live needs the owner's yes first.

## Make a video ready

```bash
tooling/knowledge/prepare-video.sh <recording> <out.mp4>
```

It needs `ffmpeg`. The result plays in every browser and on phones: H.264, 1080p at most,
30 frames a second. It stops when the result is over 100 MB, the limit of the app. Upload the
result in the editor as the video of the guide.

One job per video, 1 to 3 minutes, and made-up people only. The steps of the guide are the
script. Each video is stored twice on the server (storage and nightly copy), so check the free
disk space before you upload many.
