# QA — 14 Dec 2026 (overnight run)

These 24 screenshots of **production** (`main` @ `477da0d`) were taken with headless Chrome. The screens use a visitor session (Demo Mode) and the published **LKCSB** demo journey, taken through every stage. Pages longer than 3,200px are cropped at the bottom (4,200px for the gallery).

| Screen | 390 mobile | 768 tablet | 1440 desktop |
|---|---|---|---|
| 1 Welcome back, Jin | [view](1-welcome__mobile-390.jpg) | [view](1-welcome__tablet-768.jpg) | [view](1-welcome__desktop-1440.jpg) |
| 2 My Studio | [view](2-my-studio__mobile-390.jpg) | [view](2-my-studio__tablet-768.jpg) | [view](2-my-studio__desktop-1440.jpg) |
| 3 Project Setup | [view](3-project-setup__mobile-390.jpg) | [view](3-project-setup__tablet-768.jpg) | [view](3-project-setup__desktop-1440.jpg) |
| 4 SPARK | [view](4-spark__mobile-390.jpg) | [view](4-spark__tablet-768.jpg) | [view](4-spark__desktop-1440.jpg) |
| 5a REMIX: concepts | [view](5a-remix-concepts__mobile-390.jpg) | [view](5a-remix-concepts__tablet-768.jpg) | [view](5a-remix-concepts__desktop-1440.jpg) |
| 5b REMIX: transformation | [view](5b-remix-transformation__mobile-390.jpg) | [view](5b-remix-transformation__tablet-768.jpg) | [view](5b-remix-transformation__desktop-1440.jpg) |
| 6 BUILD | [view](6-build__mobile-390.jpg) | [view](6-build__tablet-768.jpg) | [view](6-build__desktop-1440.jpg) |
| 7 Concept Gallery | [view](7-concept-gallery__mobile-390.jpg) | [view](7-concept-gallery__tablet-768.jpg) | [view](7-concept-gallery__desktop-1440.jpg) |

**Horizontal overflow:** none on any screen at 390, 768 or 1440. A separate audit at 390 found none on any screen either.

**Paid AI calls:** zero on the QA build (`aiUsage` = 0).

**Capture artefact:** in full-page captures, pinned bars appear mid-page, for example the Project Setup footer. They sit at the bottom of the screen in real use.

## Automated suites (fake OpenAI, local)

| Suite | Result |
|---|---|
| Unit | 54/54 |
| Live smoke | 93/93 |
| Demo smoke | 57/57 (zero AI calls) |
| Journeys | 27/27 |
| Reliability | 28/28 |
| Brief audit | 60/60 |
| Production visitor replay (both journeys) | 35/37 |

The 2 replay "failures" were the test's own byte-for-byte check, which the database's JSON key ordering breaks. Re-checked directly: the files are identical, the response is marked cached, and AI usage is 0.
