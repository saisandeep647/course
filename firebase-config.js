/**
 * useas - Firebase App, Google Auth & Cloud Firestore Configuration
 * Multi-device & cross-URL real-time cloud backend
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js";
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
    getFirestore,
    initializeFirestore,
    collection,
    doc,
    getDoc,
    getDocs,
    getDocFromServer,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const BOOTSTRAPPED_ADMIN_EMAILS = [
    "saisandeeep74@gmail.com",
    "saisandeep6781@gmail.com"
];

const OperationType = {
    CREATE: "create",
    UPDATE: "update",
    DELETE: "delete",
    LIST: "list",
    GET: "get",
    WRITE: "write"
};

let app = null;
let analytics = null;
let db = null;
let auth = null;
let authReady = false;
let currentAuthUser = null;
let firebaseConfigSource = "";
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const unsubMap = new Map();
const imageCache = new Map();
const writeQueueMap = new Map();

function enqueueDocWrite(key, taskFn) {
    const prev = writeQueueMap.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => taskFn());
    writeQueueMap.set(key, next);
    next.finally(() => {
        if (writeQueueMap.get(key) === next) {
            writeQueueMap.delete(key);
        }
    });
    return next;
}

function sanitizeDocId(rawId, fallbackPrefix = "doc") {
    const cleaned = String(rawId || "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 128);
    return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(val, maxLen) {
    return String(val == null ? "" : val).slice(0, maxLen);
}

function toEpochMs(val) {
    if (!val) return 0;
    if (typeof val === "number") return val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (typeof val.seconds === "number") return val.seconds * 1000;
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function handleFirestoreError(error, operationType, path) {
    const user = auth ? auth.currentUser : null;
    const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
            userId: user ? user.uid : null,
            email: user ? user.email : null,
            emailVerified: user ? user.emailVerified : null,
            isAnonymous: user ? user.isAnonymous : null,
            tenantId: user ? user.tenantId : null,
            providerInfo: (user && Array.isArray(user.providerData) ? user.providerData : []).map(p => ({
                providerId: p.providerId || null,
                email: p.email || null
            }))
        },
        operationType,
        path
    };
    const serialized = JSON.stringify(errInfo);
    console.error("Firestore Error: ", serialized);
    throw new Error(serialized);
}

function isBootstrappedAdminUser(user = currentAuthUser) {
    if (!user || !user.emailVerified) return false;
    const email = String(user.email || "").trim().toLowerCase();
    if (typeof window !== "undefined" && window.UseasSyncUtils && typeof window.UseasSyncUtils.isAuthorizedAdminEmail === "function") {
        return window.UseasSyncUtils.isAuthorizedAdminEmail(email);
    }
    return BOOTSTRAPPED_ADMIN_EMAILS.includes(email);
}

async function testConnection() {
    if (!db) return;
    try {
        await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
            console.error("Please check your Firebase configuration.");
        }
    }
}

function extractValidFirebaseConfig(raw) {
    if (typeof window !== "undefined" && window.UseasSyncUtils && typeof window.UseasSyncUtils.extractFirebaseClientConfig === "function") {
        return window.UseasSyncUtils.extractFirebaseClientConfig(raw);
    }
    if (!raw || typeof raw !== "object") return null;
    if (Object.prototype.hasOwnProperty.call(raw, "configured")) {
        if (!raw.configured || !raw.config || typeof raw.config !== "object") return null;
        raw = raw.config;
    }
    const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
    const projectId = typeof raw.projectId === "string" ? raw.projectId.trim() : "";
    if (!apiKey || !projectId || projectId === "remixed-project-id") return null;
    return {
        apiKey,
        appId: typeof raw.appId === "string" ? raw.appId.trim() : "",
        authDomain: typeof raw.authDomain === "string" ? raw.authDomain.trim() : `${projectId}.firebaseapp.com`,
        firestoreDatabaseId: typeof raw.firestoreDatabaseId === "string" ? raw.firestoreDatabaseId.trim() : "",
        projectId,
        storageBucket: typeof raw.storageBucket === "string" ? raw.storageBucket.trim() : "",
        messagingSenderId: typeof raw.messagingSenderId === "string" ? raw.messagingSenderId.trim() : "",
        measurementId: typeof raw.measurementId === "string" ? raw.measurementId.trim() : ""
    };
}

async function resolveFirebaseConfigPayload() {
    // 1. Try Express backend config endpoint when hosted on Node server
    try {
        const res = await fetch("/api/firebase-config", { cache: "no-store" });
        if (res.ok) {
            const ctype = (res.headers.get("content-type") || "").toLowerCase();
            if (!ctype || ctype.includes("application/json")) {
                const payload = await res.json();
                const cfg = extractValidFirebaseConfig(payload);
                if (cfg) {
                    return { config: cfg, source: "api" };
                }
            }
        }
    } catch (e) {
        // Ignore and fall back to static config file next to firebase-config.js
    }

    // 2. Fallback for static hosting (e.g. GitHub Pages /course/): read ./firebase-applet-config.json
    try {
        const staticConfigUrl = new URL("./firebase-applet-config.json", import.meta.url).href;
        const staticRes = await fetch(staticConfigUrl, { cache: "no-store" });
        if (staticRes.ok) {
            const staticPayload = await staticRes.json();
            const cfg = extractValidFirebaseConfig(staticPayload);
            if (cfg) {
                return { config: cfg, source: "static-json" };
            }
        }
    } catch (e) {
        // Ignore
    }

    return null;
}

async function initFirebase() {
    try {
        const resolved = await resolveFirebaseConfigPayload();
        if (!resolved || !resolved.config) {
            console.info("Firebase not configured — running with server + LocalStorage persistence.");
            return null;
        }
        const fbConfig = resolved.config;
        firebaseConfigSource = resolved.source;

        app = initializeApp(fbConfig);
        try {
            if (fbConfig.measurementId) {
                analytics = getAnalytics(app);
            }
        } catch (e) {
            console.log("Firebase Analytics initialization skipped or offline:", e);
        }

        try {
            db = fbConfig.firestoreDatabaseId
                ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, fbConfig.firestoreDatabaseId)
                : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
        } catch (e) {
            db = fbConfig.firestoreDatabaseId
                ? getFirestore(app, fbConfig.firestoreDatabaseId)
                : getFirestore(app);
        }
        auth = getAuth(app);

        await new Promise((resolve) => {
            let settled = false;
            onAuthStateChanged(auth, (user) => {
                currentAuthUser = user || null;
                authReady = true;
                if (!settled) {
                    settled = true;
                    resolve();
                }
                window.dispatchEvent(new CustomEvent("firebase-auth-changed", {
                    detail: {
                        user: currentAuthUser ? {
                            uid: currentAuthUser.uid,
                            email: currentAuthUser.email || "",
                            displayName: currentAuthUser.displayName || "",
                            photoURL: currentAuthUser.photoURL || "",
                            emailVerified: Boolean(currentAuthUser.emailVerified),
                            isAdmin: isBootstrappedAdminUser(currentAuthUser)
                        } : null
                    }
                }));
            });
        });

        testConnection();
        return db;
    } catch (err) {
        console.warn("Firebase config load failed — running with server + LocalStorage persistence:", err);
        return null;
    }
}

await initFirebase();

function replaceListener(key, unsubFn) {
    const prev = unsubMap.get(key);
    if (typeof prev === "function") {
        try { prev(); } catch (e) {}
    }
    if (typeof unsubFn === "function") {
        unsubMap.set(key, unsubFn);
    } else {
        unsubMap.delete(key);
    }
}

function buildCourseDocPayload(course, ownerUid, includeCreateFields) {
    const id = sanitizeDocId(course.id, "course");
    const lessons = Array.isArray(course.lessons)
        ? JSON.parse(JSON.stringify(course.lessons.slice(0, 300)))
        : [];
    const thumbnail = clampStr(course.thumbnail || "", 250000);
    const payload = {
        id,
        title: clampStr(course.title || "Untitled Course", 200) || "Untitled Course",
        category: clampStr(course.category || "General", 100) || "General",
        level: clampStr(course.level || "All Levels", 60),
        description: clampStr(course.description || "", 4000),
        thumbnail,
        isTop: Boolean(course.isTop),
        isScrolling: course.isScrolling !== false,
        isPublished: course.isPublished !== false,
        lessons,
        updatedAt: serverTimestamp()
    };
    if (includeCreateFields) {
        payload.ownerUid = ownerUid;
        payload.createdAt = serverTimestamp();
    }
    return payload;
}

window.UseasFirebase = db ? {
    app,
    analytics,
    db,
    auth,
    firestore: {
        collection,
        query,
        where,
        doc,
        onSnapshot
    },
    toEpochMs,
    reportFirestoreError(error, operationType = OperationType.LIST, path = "courses") {
        try {
            handleFirestoreError(error, operationType, path);
        } catch (e) {
            return e;
        }
        return null;
    },
    isConnected: true,
    configSource: firebaseConfigSource,

    isAuthReady() {
        return authReady;
    },

    getCurrentAuthUser() {
        const user = auth ? auth.currentUser : null;
        if (!user) return null;
        return {
            uid: user.uid,
            email: user.email || "",
            displayName: user.displayName || "",
            photoURL: user.photoURL || "",
            emailVerified: Boolean(user.emailVerified),
            isAdmin: isBootstrappedAdminUser(user)
        };
    },

    isCurrentUserAdmin() {
        return isBootstrappedAdminUser(auth ? auth.currentUser : null);
    },

    async signInWithGoogle() {
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        const cred = await signInWithPopup(auth, googleProvider);
        currentAuthUser = cred.user;
        return this.getCurrentAuthUser();
    },

    detachProtectedListeners() {
        replaceListener("admin_profile", null);
        replaceListener("students", null);
        replaceListener("registrations", null);
        replaceListener("progress", null);
    },

    async signOutGoogle() {
        this.detachProtectedListeners();
        if (!auth) return;
        await signOut(auth);
        currentAuthUser = null;
    },

    async getStudentByUidFromCloud(uid, email = "") {
        if (!db || !uid) return null;
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) return null;
        const path = "students";
        try {
            const q = query(collection(db, "students"), where("uid", "==", uid));
            const snap = await getDocs(q);
            if (!snap.empty) {
                const d = snap.docs[0];
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            }
            const normEmail = String(email || user.email || "").trim().toLowerCase();
            if (normEmail && user.email && normEmail === user.email.toLowerCase()) {
                const qEmail = query(collection(db, "students"), where("email", "==", user.email));
                const snapEmail = await getDocs(qEmail);
                if (!snapEmail.empty) {
                    const d = snapEmail.docs[0];
                    const data = d.data();
                    return {
                        ...data,
                        id: data.id || d.id,
                        createdAt: toEpochMs(data.createdAt),
                        updatedAt: toEpochMs(data.updatedAt)
                    };
                }
            }
            return null;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
            return null;
        }
    },

    // ==================== COURSE IMAGES (Cross-Device) ====================
    async saveCourseImageToCloud(dataUrl, mimeType = "image/jpeg") {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return null;
        if (!dataUrl || typeof dataUrl !== "string" || dataUrl.length < 10 || dataUrl.length > 700000) {
            return null;
        }
        const imageId = sanitizeDocId(`img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
        const path = `course_images/${imageId}`;
        try {
            await setDoc(doc(db, "course_images", imageId), {
                id: imageId,
                dataUrl,
                mimeType: clampStr(mimeType, 60),
                ownerUid: user.uid,
                createdAt: serverTimestamp()
            });
            imageCache.set(imageId, dataUrl);
            return `firestore-img://${imageId}`;
        } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, path);
            return null;
        }
    },

    async getCourseImageFromCloud(imageId) {
        const cleanId = sanitizeDocId(imageId);
        if (imageCache.has(cleanId)) return imageCache.get(cleanId);
        const path = `course_images/${cleanId}`;
        try {
            const snap = await getDoc(doc(db, "course_images", cleanId));
            if (snap.exists()) {
                const data = snap.data();
                if (data && data.dataUrl) {
                    imageCache.set(cleanId, data.dataUrl);
                    return data.dataUrl;
                }
            }
            return "";
        } catch (err) {
            handleFirestoreError(err, OperationType.GET, path);
            return "";
        }
    },

    // ==================== ADMIN PROFILE ====================
    async saveAdminProfileToCloud(adminProfile) {
        const user = auth ? auth.currentUser : null;
        if (!adminProfile || !isBootstrappedAdminUser(user)) return false;
        const path = "admin_profile/primary";
        try {
            const refDoc = doc(db, "admin_profile", "primary");
            const existing = await getDoc(refDoc);
            const payload = {
                email: clampStr(adminProfile.email || user.email || BOOTSTRAPPED_ADMIN_EMAILS[0], 200),
                name: clampStr(adminProfile.name || "Admin", 150) || "Admin",
                photo: clampStr(adminProfile.photo || "", 250000),
                updatedAt: serverTimestamp()
            };
            if (existing.exists()) {
                await updateDoc(refDoc, payload);
            } else {
                await setDoc(refDoc, { ...payload, ownerUid: user.uid });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    listenAdminProfile(callback) {
        if (!isBootstrappedAdminUser(auth ? auth.currentUser : null)) {
            replaceListener("admin_profile", null);
            return;
        }
        const path = "admin_profile/primary";
        const unsub = onSnapshot(doc(db, "admin_profile", "primary"), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                callback({
                    email: d.email || "",
                    name: d.name || "",
                    photo: d.photo || "",
                    updatedAt: toEpochMs(d.updatedAt)
                });
            } else {
                callback(null);
            }
        }, (err) => {
            handleFirestoreError(err, OperationType.GET, path);
        });
        replaceListener("admin_profile", unsub);
    },

    // ==================== SITE SETTINGS ====================
    async saveSiteSettingsToCloud(settings) {
        const user = auth ? auth.currentUser : null;
        if (!settings || typeof settings !== "object" || !isBootstrappedAdminUser(user)) return false;
        const path = "site_settings/global";
        try {
            const refDoc = doc(db, "site_settings", "global");
            const existing = await getDoc(refDoc);
            const payload = {
                showAbhyasLogin: Boolean(settings.showAbhyasLogin),
                showStudentSucField: Boolean(settings.showStudentSucField),
                updatedAt: serverTimestamp()
            };
            if (existing.exists()) {
                await updateDoc(refDoc, payload);
            } else {
                await setDoc(refDoc, { ...payload, ownerUid: user.uid });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    listenSiteSettings(callback) {
        const path = "site_settings/global";
        const unsub = onSnapshot(doc(db, "site_settings", "global"), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                callback({
                    showAbhyasLogin: Boolean(d.showAbhyasLogin),
                    showStudentSucField: Boolean(d.showStudentSucField),
                    updatedAt: toEpochMs(d.updatedAt)
                });
            } else {
                callback(null);
            }
        }, (err) => {
            handleFirestoreError(err, OperationType.GET, path);
        });
        replaceListener("site_settings", unsub);
    },

    // ==================== COURSES ====================
    async saveCourseToCloud(course) {
        const user = auth ? auth.currentUser : null;
        if (!course || !course.id || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(course.id, "course");
        const path = `courses/${id}`;
        return enqueueDocWrite(path, async () => {
            try {
                const refDoc = doc(db, "courses", id);
                const existing = await getDoc(refDoc);
                if (existing.exists()) {
                    const payload = buildCourseDocPayload(course, user.uid, false);
                    delete payload.id;
                    await updateDoc(refDoc, payload);
                } else {
                    const payload = buildCourseDocPayload(course, user.uid, true);
                    await setDoc(refDoc, payload);
                }
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, path);
                return false;
            }
        });
    },

    async deleteCourseFromCloud(courseId) {
        const user = auth ? auth.currentUser : null;
        if (!courseId || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(courseId, "course");
        const path = `courses/${id}`;
        return enqueueDocWrite(path, async () => {
            try {
                await deleteDoc(doc(db, "courses", id));
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.DELETE, path);
                return false;
            }
        });
    },

    async syncCoursesToCloud(courses) {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return false;
        const list = Array.isArray(courses) ? courses : [];
        for (const c of list) {
            if (c && c.id) {
                await this.saveCourseToCloud(c);
            }
        }
        return true;
    },

    async resetCoursesInCloud() {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return false;
        const path = "courses";
        try {
            const snap = await getDocs(collection(db, "courses"));
            for (const d of snap.docs) {
                await deleteDoc(d.ref);
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    listenCourses(callback) {
        const isAdmin = isBootstrappedAdminUser(auth ? auth.currentUser : null);
        const path = "courses";
        const q = isAdmin
            ? collection(db, "courses")
            : query(collection(db, "courses"), where("isPublished", "==", true));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(list, { empty: snapshot.empty, fromCache: snapshot.metadata.fromCache });
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("courses", unsub);
    },

    subscribeCoursesCollection(callback, onError) {
        if (!db || typeof callback !== "function") return () => {};
        const isAdmin = isBootstrappedAdminUser(auth ? auth.currentUser : null);
        const path = "courses";
        const q = isAdmin
            ? collection(db, "courses")
            : query(collection(db, "courses"), where("isPublished", "==", true));

        return onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                if (typeof window !== "undefined" && window.UseasSyncUtils && typeof window.UseasSyncUtils.normalizeCourseSnapshotRecord === "function") {
                    return window.UseasSyncUtils.normalizeCourseSnapshotRecord(data, d.id, toEpochMs);
                }
                return {
                    ...data,
                    id: data.id || d.id,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            }).filter(Boolean);
            callback(list, {
                empty: snapshot.empty,
                fromCache: snapshot.metadata.fromCache,
                docChangesCount: typeof snapshot.docChanges === "function" ? snapshot.docChanges().length : list.length
            });
        }, (err) => {
            if (typeof onError === "function") {
                try { onError(err); } catch (e) {}
            }
            handleFirestoreError(err, OperationType.LIST, path);
        });
    },

    // ==================== STUDENTS ====================
    async saveStudentToCloud(student) {
        const user = auth ? auth.currentUser : null;
        if (!student || !student.id || !user || !user.emailVerified) return false;
        const isAdmin = isBootstrappedAdminUser(user);
        const id = sanitizeDocId(student.id, "std");
        const path = `students/${id}`;
        return enqueueDocWrite(path, async () => {
            try {
                const refDoc = doc(db, "students", id);
                const existing = await getDoc(refDoc);
                const existingData = existing.exists() ? (existing.data() || {}) : {};
                const existingUid = existing.exists() ? (existingData.uid || "") : "";
                const targetUid = existing.exists()
                    ? existingUid
                    : (isAdmin ? clampStr(student.uid || "", 128) : user.uid);

                const isClaimableByEmail = Boolean(
                    existing.exists() &&
                    !existingUid &&
                    existingData.email &&
                    user.email &&
                    String(existingData.email).toLowerCase() === String(user.email).toLowerCase()
                );

                if (!isAdmin && targetUid !== user.uid && !isClaimableByEmail) return false;

                const pickStr = (incomingVal, fallbackVal, maxLen) => {
                    const str = clampStr(incomingVal != null ? incomingVal : "", maxLen);
                    if (str.trim() === "" && existing.exists() && fallbackVal) {
                        return clampStr(fallbackVal, maxLen);
                    }
                    return str;
                };

                const baseFields = {
                    fullName: pickStr(student.fullName || user.displayName || "Student", existingData.fullName, 160) || "Student",
                    sucCode: pickStr(student.sucCode, existingData.sucCode, 40),
                    email: pickStr(student.email || user.email, existingData.email, 200),
                    collegeName: pickStr(student.collegeName, existingData.collegeName, 200),
                    presentStudy: pickStr(student.presentStudy, existingData.presentStudy, 120),
                    group: pickStr(student.group, existingData.group, 120),
                    updatedAt: serverTimestamp()
                };
                if (existing.exists() && isClaimableByEmail) {
                    baseFields.uid = user.uid;
                } else if (existing.exists() && isAdmin && !existingUid && student.uid) {
                    baseFields.uid = clampStr(student.uid, 128);
                }
                if (isAdmin) {
                    baseFields.isAbhyas = Boolean(student.isAbhyas);
                }

                if (existing.exists()) {
                    await updateDoc(refDoc, baseFields);
                } else {
                    await setDoc(refDoc, {
                        id,
                        uid: targetUid,
                        ...baseFields,
                        isAbhyas: isAdmin ? Boolean(student.isAbhyas) : false,
                        createdAt: serverTimestamp()
                    });
                }
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, path);
                return false;
            }
        });
    },

    async syncStudentsToCloud(students) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) return false;
        const list = Array.isArray(students) ? students : [];
        for (const s of list) {
            if (s && s.id && (isBootstrappedAdminUser(user) || !s.uid || s.uid === user.uid)) {
                await this.saveStudentToCloud(s);
            }
        }
        return true;
    },

    async deleteStudentFromCloud(studentId) {
        const user = auth ? auth.currentUser : null;
        if (!studentId || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(studentId, "std");
        const path = `students/${id}`;
        try {
            await deleteDoc(doc(db, "students", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    listenStudents(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) {
            replaceListener("students", null);
            return;
        }
        const path = "students";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "students")
            : query(collection(db, "students"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("students", unsub);
    },

    // ==================== REGISTRATIONS ====================
    async saveRegistrationToCloud(registration) {
        const user = auth ? auth.currentUser : null;
        if (!registration || !registration.id || !registration.courseId || !user || !user.emailVerified) return false;
        const isAdmin = isBootstrappedAdminUser(user);
        const id = sanitizeDocId(registration.id, "reg");
        const courseId = sanitizeDocId(registration.courseId, "course");
        const path = `registrations/${id}`;
        try {
            // Rules require referenced course to exist in /courses/{courseId}
            const courseSnap = await getDoc(doc(db, "courses", courseId));
            if (!courseSnap.exists()) return false;

            const refDoc = doc(db, "registrations", id);
            const existing = await getDoc(refDoc);
            const targetUid = existing.exists()
                ? existing.data().uid
                : (isAdmin && registration.uid ? clampStr(registration.uid, 128) : user.uid);

            if (existing.exists()) {
                if (!isAdmin) return true;
                await updateDoc(refDoc, {
                    courseTitle: clampStr(registration.courseTitle || "", 200),
                    studentId: clampStr(registration.studentId || "", 128),
                    fullName: clampStr(registration.fullName || "Student", 160) || "Student",
                    sucCode: clampStr(registration.sucCode || "", 40),
                    collegeName: clampStr(registration.collegeName || "", 200),
                    email: clampStr(registration.email || "", 200),
                    presentStudy: clampStr(registration.presentStudy || "", 120)
                });
            } else {
                await setDoc(refDoc, {
                    id,
                    uid: targetUid,
                    courseId,
                    courseTitle: clampStr(registration.courseTitle || "", 200),
                    studentId: clampStr(registration.studentId || "", 128),
                    fullName: clampStr(registration.fullName || user.displayName || "Student", 160) || "Student",
                    sucCode: clampStr(registration.sucCode || "", 40),
                    collegeName: clampStr(registration.collegeName || "", 200),
                    email: clampStr(registration.email || user.email || "", 200),
                    presentStudy: clampStr(registration.presentStudy || "", 120),
                    registeredAt: serverTimestamp()
                });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async deleteRegistrationFromCloud(registrationId) {
        const user = auth ? auth.currentUser : null;
        if (!registrationId || !user || !user.emailVerified) return false;
        const id = sanitizeDocId(registrationId, "reg");
        const path = `registrations/${id}`;
        try {
            await deleteDoc(doc(db, "registrations", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    async syncRegistrationsToCloud(registrations) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) return false;
        const list = Array.isArray(registrations) ? registrations : [];
        for (const r of list) {
            if (r && r.id && r.courseId) {
                await this.saveRegistrationToCloud(r);
            }
        }
        return true;
    },

    listenRegistrations(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) {
            replaceListener("registrations", null);
            return;
        }
        const path = "registrations";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "registrations")
            : query(collection(db, "registrations"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    registeredAt: toEpochMs(data.registeredAt)
                };
            });
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("registrations", unsub);
    },

    // ==================== PROGRESS ====================
    async saveProgressToCloud(key, progressData, explicitCourseId = "") {
        const user = auth ? auth.currentUser : null;
        if (!key || !progressData || !user || !user.emailVerified) return false;

        let courseId = explicitCourseId || progressData.courseId || "";
        if (!courseId && typeof key === "string") {
            const idx = key.indexOf("_course-");
            courseId = idx >= 0 ? key.slice(idx + 1) : key;
        }
        courseId = sanitizeDocId(courseId, "course");
        const id = sanitizeDocId(key, "prog");
        const path = `progress/${id}`;

        return enqueueDocWrite(path, async () => {
            try {
                const courseSnap = await getDoc(doc(db, "courses", courseId));
                if (!courseSnap.exists()) return false;

                const refDoc = doc(db, "progress", id);
                const existing = await getDoc(refDoc);
                const existingData = existing.exists() ? (existing.data() || {}) : {};
                if (existing.exists() && existingData.uid && existingData.uid !== user.uid && !isBootstrappedAdminUser(user)) {
                    return false;
                }

                const completedLessons = Array.isArray(progressData.completedLessons)
                    ? progressData.completedLessons.filter(x => typeof x === "string").slice(0, 500)
                    : [];

                const mutableFields = {
                    completedLessons,
                    lastWatchedLessonId: progressData.lastWatchedLessonId ? clampStr(progressData.lastWatchedLessonId, 128) : null,
                    timestamps: (progressData.timestamps && typeof progressData.timestamps === "object")
                        ? JSON.parse(JSON.stringify(progressData.timestamps))
                        : {},
                    notes: (progressData.notes && typeof progressData.notes === "object")
                        ? JSON.parse(JSON.stringify(progressData.notes))
                        : {},
                    examResults: (progressData.examResults && typeof progressData.examResults === "object")
                        ? JSON.parse(JSON.stringify(progressData.examResults))
                        : {},
                    updatedAt: serverTimestamp()
                };

                if (existing.exists()) {
                    await updateDoc(refDoc, mutableFields);
                } else {
                    await setDoc(refDoc, {
                        id,
                        uid: user.uid,
                        courseId,
                        ...mutableFields
                    });
                }
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, path);
                return false;
            }
        });
    },

    async syncProgressToCloud(progressMap) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified || !progressMap || typeof progressMap !== "object") return false;
        for (const [k, val] of Object.entries(progressMap)) {
            if (k && val && typeof val === "object") {
                await this.saveProgressToCloud(k, val);
            }
        }
        return true;
    },

    listenProgress(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user || !user.emailVerified) {
            replaceListener("progress", null);
            return;
        }
        const path = "progress";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "progress")
            : query(collection(db, "progress"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const map = {};
            snapshot.docs.forEach((d) => {
                const data = d.data();
                map[data.id || d.id] = {
                    ...data,
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(map);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("progress", unsub);
    }
} : null;

if (window.UseasFirebase) {
    window.dispatchEvent(new CustomEvent("firebase-ready"));
}
