<p align="center"><a href="https://yonghongzhang-io.github.io/talk-practice/"><img src="assets/banner.svg" alt="Talk Practice: practise your talk in English. Your files stay in your browser." width="100%"></a></p>

<h1 align="center">Talk Practice</h1>

<p align="center"><b><a href="https://yonghongzhang-io.github.io/talk-practice/">Open Talk Practice</a></b><br>Free. No account, no installation, no API key.</p>

Drop your slides (PowerPoint or PDF) and, if it is not in the speaker notes, your script (Word or text). You get:

- **Slides**: your script with stress and pauses marked, in three steps: script, keywords, picture only. Click a sentence to hear it, or repeat after the voice.
- **Pronunciation**: the hard words in your own script, with the stressed syllable shown.
- **Questions**: common questions to answer aloud, and sentences for difficult moments.
- **Big picture**: the whole talk in 60 to 90 seconds, without slides.
- **Full run**: timed and recorded, slide by slide.
- **Plan**: what to practise each day until the talk.

The script must be in English. It works on a computer or a phone; Chrome on a computer has the most features.

## Your files stay with you

There is no server. Slides, scripts and recordings are read and kept in your own browser and are not uploaded. Deleting a talk, or clearing the browser's data for this site, removes them.

Two things are downloaded when they are needed: a pronunciation dictionary and the natural voice (90 to 330 MB, once; the page asks first). The natural voice is the default on computers; on phones, where it is slow, the browser's own voice is. "Real people" opens YouGlish with the one word you clicked.

## Run it yourself

Any static web server will do:

```
python3 -m http.server
```

## Built with

[JSZip](https://stuk.github.io/jszip/) and [PDF.js](https://mozilla.github.io/pdf.js/) (in `vendor/`, with their licences), [kokoro-js](https://www.npmjs.com/package/kokoro-js) and [phonemizer](https://www.npmjs.com/package/phonemizer).
