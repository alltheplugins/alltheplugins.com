# ATP Fabulous EQ
---
A 24-band parametric and dynamic EQ with per-band routing and EQ Match preview against a captured reference spectrum.

**Release version:** v1.1

![ATP Fabulous EQ editor and spectrum display](screenshots/ATP-Fabulous-EQ.png)

# Overview
---
ATP Fabulous EQ is a 24-band parametric and dynamic EQ for shaping individual tracks or a whole mix. Double-click the graph to add a band, then drag it to the frequency and gain you want. Use per-band routing to choose where each correction applies.

Use a static cut when a track needs less of a frequency all the time. If the problem only jumps out on certain notes or words, turn on **Dynamic** for that band and let the adjustment follow the signal instead.

Use **EQ Match** when you have a reference tone in mind. Capture the input and reference spectra, set the amount and band count, then preview the result before applying it. Start from a preset if you want a starting point, and use **A/B** to compare two settings or **Undo** to step back.

# Downloads
---
| Platform | Format | Download |
| --- | --- | --- |
| macOS | VST3 + AU | [Mac Installer · VST3 & AU](https://github.com/ALLTHEPLUGINS/all-the-plugins/releases/download/fabulous-eq-v1.1/ATP-Fabulous-EQ-1.1.0-macOS.pkg) |
| Windows x64 | VST3 | [Windows VST3](https://github.com/alltheplugins/all-the-plugins/releases/download/fabulous-eq-v1.1/ATP-Fabulous-EQ-1.1.0-Windows-x64.zip) |

# Installation
---
**Mac**

Close your DAW and open the Mac installer. Choose VST3, AU, or both, then reopen your DAW and add ATP Fabulous EQ as an audio effect.

**Windows x64**

Close your DAW and extract the ZIP. Copy the whole `ATP Fabulous EQ.vst3` folder to `C:\Program Files\Common Files\VST3`. Reopen your DAW, rescan VST3 effects if needed, and add ATP Fabulous EQ as an audio effect. The ZIP is not an executable installer and does not include a native Windows Arm64 build.

# Controls
---
| Control | Behavior |
| --- | --- |
| EQ graph | Double-click to create a band. Drag it left or right for frequency and up or down for gain. |
| Band routing | Choose the channel routing for the selected band. |
| Dynamic | Make the selected band respond to the signal instead of applying a fixed adjustment. |
| EQ Match | Capture input and reference spectra, choose the amount and band count, and preview before applying the match. |
| Presets | Pick a starting point from the top bar. |
| A/B | Switch between two sets of settings. Use Copy A to B (or Copy B to A) to carry settings across before comparing. |
| Analyzer | Choose what the analyzer shows. Pre + Post displays the input and processed signal. |
| Undo / Redo | Step backward or forward through edits. |
| Help | Open the plug-in’s built-in guidance. |

# Release notes
---
**v1.1**

An update focused on a smoother, more reliable editing experience.

- Fixed dynamic range handles appearing when dynamics are disabled or the range is zero. Range settings are preserved when dynamics are re-enabled or an edit is undone.
- Improved selection of small dynamic ranges and refined the threshold and Auto control layout.
- Fixed overlapping controls and readouts near the bottom of the editor.
- Improved knob and slider dragging for more consistent adjustments.
- Fixed Analyzer menu interaction, filter shape icons, and menu placement.

Available as VST3 for Windows and VST3 and AU for macOS.

**v1.0**

Shape individual tracks or a complete mix with up to 24 bands, each with its own routing. Double-click the graph to add a band, then drag to adjust its frequency and gain. Turn on Dynamic when a cut or boost should follow the signal instead of staying fixed.

With EQ Match, capture the input and reference spectra, choose the amount and band count, then preview the match before deciding whether to keep it. Use the preset selector to get started, A/B to compare settings, and Undo to step back.

Run the Mac installer, choose VST3 or AU, then reopen your DAW.

On Windows, extract the ZIP, copy the VST3 bundle into C:\Program Files\Common Files\VST3, then reopen or rescan your DAW.

# License
---
MIT License



Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
