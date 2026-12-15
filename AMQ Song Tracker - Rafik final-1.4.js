// ==UserScript==
// @name         AMQ Song Tracker - Rafik final
// @namespace    https://github.com/Sayuriiipiano
// @version      1.4
// @description  AMQ Song Tracker for Rafik - Songs + CSL Data + Play History + Daily Stats + Typed/MC Stats + Exact Guess Time
// @author       Sayuriiipiano
// @match        https://animemusicquiz.com/*
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @updateURL    https://raw.githubusercontent.com/Sayuriiipiano/-AMQ-Song-Tracker---Rafik-final/main/AMQ%20Song%20Tracker%20-%20Rafik%20final-1.4.js
// @downloadURL  https://raw.githubusercontent.com/Sayuriiipiano/-AMQ-Song-Tracker---Rafik-final/main/AMQ%20Song%20Tracker%20-%20Rafik%20final-1.4.js
// ==/UserScript==

(function () {

    'use strict';


    // =========================================================
    // RAFIK GOOGLE APPS SCRIPT
    // =========================================================

    const GOOGLE_SCRIPT_URL =
        'https://script.google.com/macros/s/AKfycbxWqf0xX76-nYofRCsHkWnipqxLcFVj0G1ljSJkL14FvZ4yX1T3N0jFWXrkqAX_D9sQ/exec';


    // =========================================================
    // PLAYER
    // =========================================================

    const PLAYER_NAME = 'Rafik';


    // =========================================================
    // ANSWER METHOD TRACKING
    // =========================================================

    let lastAnswerMethod = '';
    let answerMethodHooksInstalled = false;


    function installAnswerMethodTracking() {

        const quiz = unsafeWindow.quiz;
        const answerInput = quiz && quiz.answerInput;

        if (!answerInput) return false;

        let installedAny = false;

        const typingInput = answerInput.typingInput;
        if (
            typingInput &&
            typeof typingInput.submitAnswer === 'function' &&
            !typingInput.submitAnswer.__rafikMethodWrapped
        ) {
            const originalTypingSubmit = typingInput.submitAnswer;
            const wrappedTypingSubmit = function () {
                lastAnswerMethod = 'typed';
                return originalTypingSubmit.apply(this, arguments);
            };
            wrappedTypingSubmit.__rafikMethodWrapped = true;
            typingInput.submitAnswer = wrappedTypingSubmit;
            installedAny = true;
            console.log('⌨️ RAFIK: Manual typing answer hook installed.');
        } else if (typingInput && typingInput.submitAnswer && typingInput.submitAnswer.__rafikMethodWrapped) {
            installedAny = true;
        }

        const multipleChoice = answerInput.multipleChoice;
        if (
            multipleChoice &&
            typeof multipleChoice.submitAnswer === 'function' &&
            !multipleChoice.submitAnswer.__rafikMethodWrapped
        ) {
            const originalMultipleChoiceSubmit = multipleChoice.submitAnswer;
            const wrappedMultipleChoiceSubmit = function () {
                lastAnswerMethod = 'mc';
                return originalMultipleChoiceSubmit.apply(this, arguments);
            };
            wrappedMultipleChoiceSubmit.__rafikMethodWrapped = true;
            multipleChoice.submitAnswer = wrappedMultipleChoiceSubmit;
            installedAny = true;
            console.log('🔘 RAFIK: Multiple-choice answer hook installed.');
        } else if (multipleChoice && multipleChoice.submitAnswer && multipleChoice.submitAnswer.__rafikMethodWrapped) {
            installedAny = true;
        }

        answerMethodHooksInstalled = !!(
            typingInput && typingInput.submitAnswer && typingInput.submitAnswer.__rafikMethodWrapped &&
            multipleChoice && multipleChoice.submitAnswer && multipleChoice.submitAnswer.__rafikMethodWrapped
        );

        return answerMethodHooksInstalled;
    }


    function retryAnswerMethodTracking() {
        if (answerMethodHooksInstalled) return;
        if (!installAnswerMethodTracking()) {
            setTimeout(retryAnswerMethodTracking, 500);
        }
    }


    // =========================================================
    // GLOBAL MEDIA STORAGE
    // =========================================================

    unsafeWindow.__rafikAMQRealMedia = null;


    // =========================================================
    // GUESS TIMER STORAGE
    // =========================================================

    unsafeWindow.__rafikGuessTimer = {
        startedAt: null,
        lastTimerValue: null
    };


    console.log(
        '🎵 AMQ Song Tracker - RAFIK v1.3 loaded!'
    );


    // =========================================================
    // HELPER
    // =========================================================

    function getNativeGuessTime(selfResult) {

        // -----------------------------------------------------
        // FIRST: AMQ'S OWN answerTimeing
        // -----------------------------------------------------

        const native =
            selfResult &&
            selfResult.answerTimeing;

        if (
            native != null &&
            Number.isFinite(Number(native))
        ) {

            const value =
                Number(native);

            if (value >= 0) {

                console.log(
                    '⏱️ RAFIK: Native AMQ answer time:',
                    value,
                    'seconds'
                );

                return value;

            }

        }


        // -----------------------------------------------------
        // SECOND: CHECK OTHER POSSIBLE AMQ NAMES
        // -----------------------------------------------------

        const possibleNames = [
            'answerTime',
            'answerTiming',
            'guessTime',
            'time',
            'answerTimeInSeconds'
        ];


        for (
            let i = 0;
            i < possibleNames.length;
            i++
        ) {

            const key =
                possibleNames[i];


            const value =
                selfResult &&
                selfResult[key];


            if (
                value != null &&
                Number.isFinite(Number(value))
            ) {

                const number =
                    Number(value);


                if (number >= 0) {

                    console.log(
                        '⏱️ RAFIK: Found AMQ guess time via',
                        key,
                        ':',
                        number,
                        'seconds'
                    );

                    return number;

                }

            }

        }


        return '';

    }


    // =========================================================
    // FIND AMQ TIMER ELEMENT
    // =========================================================

    function findAMQTimerValue() {

        const possibleSelectors = [

            '#qpAnswerTime',

            '#qpAnswerTimer',

            '#answerTime',

            '#answerTimer',

            '.qpAnswerTime',

            '.qpAnswerTimer',

            '.answerTime',

            '.answerTimer',

            '#quizAnswerTime',

            '#quizAnswerTimer'

        ];


        for (
            let i = 0;
            i < possibleSelectors.length;
            i++
        ) {

            const element =
                document.querySelector(
                    possibleSelectors[i]
                );


            if (!element) {
                continue;
            }


            const text =
                (
                    element.textContent ||
                    element.innerText ||
                    ''
                ).trim();


            const match =
                text.match(
                    /(\d+(?:\.\d+)?)/
                );


            if (match) {

                const value =
                    Number(match[1]);


                if (
                    Number.isFinite(value) &&
                    value >= 0
                ) {

                    return value;

                }

            }

        }


        return null;

    }


    // =========================================================
    // WAIT FOR AMQ
    // =========================================================

    function waitForAMQ() {

        if (!unsafeWindow.setupDocumentDone) {

            setTimeout(
                waitForAMQ,
                500
            );

            return;
        }


        console.log(
            '🎵 AMQ is ready! RAFIK tracker active.'
        );

        retryAnswerMethodTracking();


        // =====================================================
        // NEXT VIDEO INFO
        // =====================================================

        new unsafeWindow.Listener(
            'quiz next video info',
            function (data) {

                console.log(
                    '🎬 RAFIK: NEXT VIDEO INFO RECEIVED'
                );

                lastAnswerMethod = '';


                // -------------------------------------------------
                // RESET OLD GUESS TIME
                // -------------------------------------------------

                unsafeWindow.__rafikGuessTimer = {

                    startedAt: null,

                    lastTimerValue: null

                };


                const videoInfo =
                    data &&
                    data.videoInfo;


                if (!videoInfo) {

                    console.warn(
                        '⚠️ RAFIK: No videoInfo found.'
                    );

                    return;
                }


                const videoMap =
                    videoInfo.videoMap || {};


                const media = {

                    audio: '',
                    video480: '',
                    video720: '',

                    startPoint:
                        data.startPoint != null
                            ? data.startPoint
                            : '',

                    videoId:
                        videoInfo.id != null
                            ? videoInfo.id
                            : ''

                };


                // =================================================
                // FIND ACTUAL PLAYBACK MEDIA
                // =================================================

                Object.keys(videoMap).forEach(
                    function (provider) {

                        const providerMap =
                            videoMap[provider];


                        if (!providerMap) {
                            return;
                        }


                        // Audio

                        if (
                            !media.audio &&
                            providerMap[0]
                        ) {

                            media.audio =
                                providerMap[0];

                        }


                        // 480p

                        if (
                            !media.video480 &&
                            providerMap[480]
                        ) {

                            media.video480 =
                                providerMap[480];

                        }


                        // 720p

                        if (
                            !media.video720 &&
                            providerMap[720]
                        ) {

                            media.video720 =
                                providerMap[720];

                        }

                    }
                );


                unsafeWindow.__rafikAMQRealMedia =
                    media;


                console.log(
                    '🎬 RAFIK MEDIA STORED:',
                    media
                );

            }
        ).bindListener();


        // =====================================================
        // ANSWER RESULTS
        // =====================================================

        new unsafeWindow.Listener(
            'answer results',
            function (event) {

                console.log(
                    '================================'
                );


                console.log(
                    '🎵 RAFIK SONG RESULT DETECTED!'
                );


                // =================================================
                // QUIZ
                // =================================================

                const quiz =
                    unsafeWindow.quiz;


                if (
                    !quiz ||
                    !quiz.players
                ) {

                    console.error(
                        '❌ RAFIK: Could not find AMQ quiz.'
                    );

                    return;
                }


                // =================================================
                // FIND RAFIK / SELF
                // =================================================

                const self =
                    Object.values(
                        quiz.players
                    ).find(
                        function (player) {

                            return (
                                player.isSelf &&
                                player._inGame
                            );

                        }
                    );


                if (!self) {

                    console.error(
                        '❌ RAFIK: Could not find yourself.'
                    );

                    return;
                }


                // =================================================
                // FIND RESULT
                // =================================================

                const selfResult =
                    event.players &&
                    event.players.find(
                        function (player) {

                            return (
                                player.gamePlayerId ===
                                self.gamePlayerId
                            );

                        }
                    );


                if (!selfResult) {

                    console.error(
                        '❌ RAFIK: Could not find your result.'
                    );

                    return;
                }


                // =================================================
                // PLAYER NAME
                // =================================================

                const playerName =
                    PLAYER_NAME;


                // =================================================
                // GUESS TIME
                // =================================================

                let guessTime =
                    getNativeGuessTime(
                        selfResult
                    );


                // -------------------------------------------------
                // LOG NATIVE VALUE
                // -------------------------------------------------

                console.log(
                    '⏱️ RAFIK: Native answerTimeing:',
                    selfResult.answerTimeing
                );


                // -------------------------------------------------
                // FALLBACK
                //
                // If AMQ doesn't send answerTimeing, inspect the
                // visible AMQ timer.
                // -------------------------------------------------

                if (
                    guessTime === ''
                ) {

                    const visibleTimer =
                        findAMQTimerValue();


                    if (
                        visibleTimer != null
                    ) {

                        guessTime =
                            visibleTimer;


                        console.log(
                            '⏱️ RAFIK: AMQ visible timer:',
                            guessTime,
                            'seconds'
                        );

                    }

                }


                // -------------------------------------------------
                // FINAL FALLBACK
                // -------------------------------------------------

                if (
                    guessTime === ''
                ) {

                    console.warn(
                        '⚠️ RAFIK: AMQ native guess time unavailable.'
                    );

                }


                // =================================================
                // LIST STATUS
                //
                // null / 0 = OFFLIST
                // 2      = ONLIST
                //
                // Correct is completely independent.
                // =================================================

                const listStatus =
                    selfResult.listStatus != null
                        ? selfResult.listStatus
                        : 0;


                const fromMyList =
                    Number(listStatus) !== 0;


                // =================================================
                // LIST NUMBER
                // =================================================

                const listNumber =
                    selfResult.listNumber != null
                        ? selfResult.listNumber
                        : (
                            selfResult.listIndex != null
                                ? selfResult.listIndex
                                : (
                                    selfResult.listNumberInList != null
                                        ? selfResult.listNumberInList
                                        : ''
                                )
                        );


                // =================================================
                // WATCHED
                // =================================================

                const watched =
                    selfResult.watched != null
                        ? selfResult.watched
                        : (
                            selfResult.isWatched != null
                                ? selfResult.isWatched
                                : ''
                        );


                // =================================================
                // LIKED STATE
                // =================================================

                const likedState =
                    selfResult.likedState != null
                        ? selfResult.likedState
                        : (
                            selfResult.liked != null
                                ? selfResult.liked
                                : ''
                        );


                // =================================================
                // SESSION ID
                // =================================================

                const sessionId =
                    (
                        event &&
                        event.sessionId != null
                    )
                        ? event.sessionId
                        : (
                            event &&
                            event.gameSessionId != null
                                ? event.gameSessionId
                                : (
                                    event &&
                                    event.quizSessionId != null
                                        ? event.quizSessionId
                                        : (
                                            quiz &&
                                            quiz.sessionId != null
                                                ? quiz.sessionId
                                                : (
                                                    quiz &&
                                                    quiz.gameSessionId != null
                                                        ? quiz.gameSessionId
                                                        : (
                                                            quiz &&
                                                            quiz.gameId != null
                                                                ? quiz.gameId
                                                                : ''
                                                        )
                                                )
                                        )
                                )
                        );


                // =================================================
                // SONG INFO
                // =================================================

                const song =
                    event.songInfo;


                if (!song) {

                    console.error(
                        '❌ RAFIK: event.songInfo missing.'
                    );

                    return;
                }


                // =================================================
                // SITE IDS
                // =================================================

                const siteIds =
                    song.siteIds || {};


                // =================================================
                // AMQ SONG ID
                // =================================================

                const amqSongId =
                    song.id != null
                        ? song.id
                        : '';


                // =================================================
                // VIDEO TARGET MAP
                // =================================================

                const videoTargetMap =
                    song.videoTargetMap || {};


                const catboxTarget =
                    videoTargetMap.catbox || {};


                const targetAudio =
                    catboxTarget[0] ||
                    '';


                const target480 =
                    catboxTarget[480] ||
                    '';


                const target720 =
                    catboxTarget[720] ||
                    '';


                // =================================================
                // SONG TYPE
                // =================================================

                const rawType =
                    song.songType != null
                        ? song.songType
                        : song.type;


                const rawTypeNumber =
                    song.songTypeNumber != null
                        ? song.songTypeNumber
                        : song.typeNumber;


                let songTypeText;


                if (
                    Number(rawType) === 3
                ) {

                    songTypeText =
                        'Insert Song';

                } else if (
                    Number(rawType) === 2
                ) {

                    songTypeText =
                        'Ending ' +
                        (
                            rawTypeNumber ||
                            1
                        );

                } else {

                    songTypeText =
                        'Opening ' +
                        (
                            rawTypeNumber ||
                            1
                        );

                }


                // =================================================
                // MAL ID
                // =================================================

                const malId =
                    song.malId != null
                        ? song.malId
                        : (
                            siteIds.malId != null
                                ? siteIds.malId
                                : ''
                        );


                // =================================================
                // ANN SONG ID
                // =================================================

                const annSongId =
                    song.annSongId != null
                        ? song.annSongId
                        : '';


                // =================================================
                // SONG NAME
                // =================================================

                const songName =
                    song.songName || '';


                // =================================================
                // TRACKER SONG ID
                // =================================================

                const songId =
                    String(malId) +
                    '_' +
                    String(songName);


                // =================================================
                // BASIC DATA
                // =================================================

                const anime =
                    song.animeRomajiName ||
                    (
                        song.animeNames &&
                        song.animeNames.romaji
                    ) ||
                    '';


                const artist =
                    song.artist ||
                    song.songArtist ||
                    '';


                const difficulty =
                    Number(
                        song.songDifficulty != null
                            ? song.songDifficulty
                            : (
                                song.animeDifficulty != null
                                    ? song.animeDifficulty
                                    : 0
                            )
                    );


                // =================================================
                // CORRECT
                // =================================================

                const correct =
                    selfResult.correct === true;

                const answerMethod = lastAnswerMethod;
                lastAnswerMethod = '';

                if (!answerMethod) {
                    console.warn('⚠️ RAFIK: Answer method hook did not register for this answer.');
                } else {
                    console.log('🎯 RAFIK ANSWER METHOD:', answerMethod);
                }


                // =================================================
                // REAL MEDIA
                // =================================================

                let realMedia =
                    unsafeWindow.__rafikAMQRealMedia;


                if (!realMedia) {

                    console.warn(
                        '⚠️ RAFIK: No media captured.'
                    );


                    realMedia = {

                        audio: '',
                        video480: '',
                        video720: '',
                        startPoint: '',
                        videoId: ''

                    };

                }


                // =================================================
                // AMQ VIDEO ID
                // =================================================

                const amqVideoId =
                    realMedia.videoId != null
                        ? realMedia.videoId
                        : '';


                // =================================================
                // FINAL DATA
                // =================================================

                const data = {

                    // PLAYER

                    playerName:
                        playerName,


                    // SONG IDENTITY

                    songId:
                        songId,

                    anime:
                        anime,

                    songType:
                        songTypeText,

                    song:
                        songName,

                    artist:
                        artist,

                    difficulty:
                        difficulty,


                    // RESULT

                    correct:
                        correct,

                    answerMethod:
                        answerMethod,


                    // GUESS TIME

                    guessTime:
                        guessTime,


                    // MY LIST

                    listStatus:
                        listStatus,

                    fromMyList:
                        fromMyList,


                    // PLAY HISTORY DATA

                    listNumber:
                        listNumber,

                    watched:
                        watched,

                    likedState:
                        likedState,

                    sessionId:
                        sessionId,


                    // AMQ IDS

                    amqSongId:
                        amqSongId,

                    amqVideoId:
                        amqVideoId,


                    // FULL SONG INFO

                    songInfo:
                        song,


                    // REAL MEDIA

                    realMedia:
                        realMedia,


                    // SITE IDS

                    malId:
                        malId,

                    annSongId:
                        annSongId,


                    // VIDEO TARGETS

                    videoTargetMap:
                        videoTargetMap,

                    targetAudio:
                        targetAudio,

                    target480:
                        target480,

                    target720:
                        target720

                };


                // =================================================
                // LOGGING
                // =================================================

                console.log(
                    '🎵 RAFIK SONG:',
                    songName
                );


                console.log(
                    '🎤 RAFIK ARTIST:',
                    artist
                );


                console.log(
                    '🆔 RAFIK SONG ID:',
                    songId
                );


                console.log(
                    '🆔 RAFIK AMQ SONG ID:',
                    amqSongId
                );


                console.log(
                    '🎬 RAFIK AMQ VIDEO ID:',
                    amqVideoId
                );


                console.log(
                    '👤 RAFIK PLAYER:',
                    playerName
                );


                console.log(
                    '⏱️ RAFIK GUESS TIME:',
                    guessTime,
                    'seconds'
                );


                console.log(
                    '✅ RAFIK CORRECT:',
                    correct
                );


                console.log(
                    '📋 RAFIK LIST STATUS:',
                    listStatus
                );


                console.log(
                    '📋 RAFIK FROM MY LIST:',
                    fromMyList
                );


                console.log(
                    '📋 RAFIK LIST NUMBER:',
                    listNumber
                );


                console.log(
                    '👁️ RAFIK WATCHED:',
                    watched
                );


                console.log(
                    '❤️ RAFIK LIKED STATE:',
                    likedState
                );


                console.log(
                    '🎮 RAFIK SESSION ID:',
                    sessionId
                );


                console.log(
                    '📤 Sending to RAFIK Google Sheets...'
                );


                // =================================================
                // SEND TO GOOGLE SHEETS
                // =================================================

                GM_xmlhttpRequest({

                    method:
                        'POST',

                    url:
                        GOOGLE_SCRIPT_URL,

                    headers: {

                        'Content-Type':
                            'application/json'

                    },

                    data:
                        JSON.stringify(data),


                    onload:
                        function (response) {

                            console.log(
                                '📥 RAFIK Google Sheets response:',
                                response.responseText
                            );

                        },


                    onerror:
                        function (error) {

                            console.error(
                                '❌ RAFIK Google Sheets failed:',
                                error
                            );

                        }

                });


                console.log(
                    '================================'
                );

            }
        ).bindListener();


        console.log(
            '🎵 RAFIK tracker listeners active!'
        );

    }


    // =========================================================
    // START
    // =========================================================

    waitForAMQ();

})();