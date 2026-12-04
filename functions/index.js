const {setGlobalOptions} = require("firebase-functions");
const {onRequest} = require("firebase-functions/https");

const express = require("express");
const admin = require("firebase-admin");
const bcrypt = require("bcrypt");
const Busboy = require("busboy");
const crypto = require("crypto");

admin.initializeApp({ storageBucket: "project4131-41dfd.firebasestorage.app" });
const db = admin.firestore();
const bucket = admin.storage().bucket();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const session = require("express-session");

app.use(session({
    name: "__session",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

app.use('/css', express.static('css'));
app.use('/img', express.static('img'));
app.use('/js', express.static('js'));

const ANIMAL_TYPES = {
    Goat: "/ourGoats.html",
    Chicken: "/ourChickens.html",
    Equine: "/ourEquine.html"
};
const ANIMAL_STATUSES = ["Available", "Reserved", "Sold", "Not for sale"];
const ANIMAL_SEXES = ["Male", "Female"];
const IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif"
};

/* ---------- Pages (all plain HTML in the html folder) ---------- */

function sendPage(file) {
    return (req, res) => res.sendFile(`html/${file}`, { root: "." });
}

app.get("/", sendPage("welcome.html"));
app.get("/welcome.html", sendPage("welcome.html"));
app.get("/contact.html", sendPage("contact.html"));
app.get("/login.html", sendPage("login.html"));
app.get("/ourGoats.html", sendPage("ourGoats.html"));
app.get("/ourChickens.html", sendPage("ourChickens.html"));
app.get("/ourEquine.html", sendPage("ourEquine.html"));
app.get("/goatKidding.html", sendPage("goatKidding.html"));

app.get("/addAnimal.html", (req, res) => {
    if (!req.session.userId) {
        res.redirect("/login.html");
    } else {
        res.sendFile("html/addAnimal.html", { root: "." });
    }
});

app.get("/addKidding.html", (req, res) => {
    if (!req.session.userId) {
        res.redirect("/login.html");
    } else {
        res.sendFile("html/addKidding.html", { root: "." });
    }
});

/* ---------- Auth ---------- */

app.post("/login", async (req, res) => {
    const postData = req.body;
    try {
        const snapshot = await db.collection("Users").where("username", "==", postData.username).get();

        if (snapshot.empty) {
            return res.status(401).send({ success: false });
        }

        const hashPass = snapshot.docs[0].data().password;

        if (bcrypt.compareSync(postData.password, hashPass)) {
            req.session.userId = postData.username;
            res.status(200).send({ success: true });
        } else {
            res.status(401).send({ success: false });
        }
    } catch (error) {
        console.error(error);
        res.status(500).send("Error");
    }
});

app.get("/login-status", (req, res) => {
    res.json({ loggedIn: !!req.session.userId });
});

app.get("/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/welcome.html");
});

/* ---------- Animals ---------- */

// Parses a multipart form from req.rawBody (Cloud Functions has already read the stream)
function parseMultipart(req) {
    return new Promise((resolve, reject) => {
        const fields = {};
        let file = null;
        let tooLarge = false;

        const bb = Busboy({
            headers: req.headers,
            limits: { fileSize: 5 * 1024 * 1024, files: 1 }
        });

        bb.on("field", (name, value) => {
            fields[name] = value;
        });

        bb.on("file", (name, stream, info) => {
            const chunks = [];
            stream.on("data", chunk => chunks.push(chunk));
            stream.on("limit", () => { tooLarge = true; });
            stream.on("end", () => {
                const buffer = Buffer.concat(chunks);
                if (buffer.length > 0 && !tooLarge) {
                    file = { buffer, mimetype: info.mimeType };
                }
            });
        });

        bb.on("error", reject);
        bb.on("close", () => resolve({ fields, file, tooLarge }));
        bb.end(req.rawBody);
    });
}

// GET /animals?type=Goat
app.get("/animals", async (req, res) => {
    try {
        let query = db.collection("Animals");
        if (req.query.type) {
            query = query.where("type", "==", req.query.type);
        }
        const snapshot = await query.get();
        const animals = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        res.json(animals);
    } catch (error) {
        console.error("Error fetching animals:", error);
        res.status(500).json({ message: "Error fetching animals" });
    }
});

app.post("/animals", async (req, res) => {
    if (!req.session.userId) {
        return res.redirect("/login.html");
    }

    try {
        const { fields, file, tooLarge } = await parseMultipart(req);
        const { type, name, birthday, color, status, sex } = fields;

        if (!(type in ANIMAL_TYPES) || !name || !birthday || !color
            || !ANIMAL_STATUSES.includes(status) || !ANIMAL_SEXES.includes(sex)) {
            return res.status(400).send("Invalid animal data");
        }
        if (tooLarge) {
            return res.status(400).send("Photo is too large (max 5 MB)");
        }
        if (!file || !(file.mimetype in IMAGE_TYPES)) {
            return res.status(400).send("A photo is required (jpg, png, webp, or gif, max 5 MB)");
        }

        const photo = `${Date.now()}-${crypto.randomUUID()}.${IMAGE_TYPES[file.mimetype]}`;

        await bucket.file(`animals/${photo}`).save(file.buffer, {
            contentType: file.mimetype
        });

        await db.collection("Animals").add({
            type, name, birthday, color, status, sex, photo,
            createdAt: Date.now()
        });

        res.redirect(ANIMAL_TYPES[type]);
    } catch (error) {
        console.error("Error adding animal:", error);
        res.status(500).send("Error adding animal");
    }
});

// Streams a photo out of Firebase Storage
app.get("/animal-photos/:file", (req, res) => {
    const file = bucket.file(`animals/${req.params.file}`);
    res.set("Cache-Control", "public, max-age=86400");
    file.createReadStream()
        .on("error", () => res.status(404).send("Not found"))
        .pipe(res);
});


app.delete("/animals/:id", async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Not logged in" });
    }

    try {
        const ref = db.collection("Animals").doc(req.params.id);
        const doc = await ref.get();

        if (doc.exists && doc.data().photo) {
            await bucket.file(`animals/${doc.data().photo}`).delete({ ignoreNotFound: true });
        }
        await ref.delete();
        res.json({ message: "Animal deleted" });
    } catch (error) {
        console.error("Error deleting animal:", error);
        res.status(500).json({ message: "Error deleting animal" });
    }
});

/* ---------- Goat Kidding prospects ---------- */

// GET /kidding  (public, like the animal lists)
app.get("/kidding", async (req, res) => {
    try {
        const snapshot = await db.collection("Kidding").get();
        const prospects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        res.json(prospects);
    } catch (error) {
        console.error("Error fetching kidding prospects:", error);
        res.status(500).json({ message: "Error fetching kidding prospects" });
    }
});

// POST /kidding  { sireId, damId, dueDate }  (admin only)
app.post("/kidding", async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Not logged in" });
    }

    try {
        const { sireId, damId, dueDate } = req.body;

        if (!sireId || !damId || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate || "")) {
            return res.status(400).json({ message: "Pick a sire, a dam, and a due date." });
        }

        // Make sure the parents really are a male goat and a female goat
        const [sireDoc, damDoc] = await Promise.all([
            db.collection("Animals").doc(String(sireId)).get(),
            db.collection("Animals").doc(String(damId)).get()
        ]);
        const sire = sireDoc.exists ? sireDoc.data() : null;
        const dam = damDoc.exists ? damDoc.data() : null;

        if (!sire || sire.type !== "Goat" || sire.sex !== "Male") {
            return res.status(400).json({ message: "The sire must be a male goat." });
        }
        if (!dam || dam.type !== "Goat" || dam.sex !== "Female") {
            return res.status(400).json({ message: "The dam must be a female goat." });
        }

        const ref = await db.collection("Kidding").add({
            sireId: String(sireId),
            damId: String(damId),
            dueDate,
            createdAt: Date.now()
        });

        res.status(201).json({ id: ref.id });
    } catch (error) {
        console.error("Error adding kidding prospect:", error);
        res.status(500).json({ message: "Error adding kidding prospect" });
    }
});

// DELETE /kidding/:id  (admin only)
app.delete("/kidding/:id", async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Not logged in" });
    }

    try {
        await db.collection("Kidding").doc(req.params.id).delete();
        res.json({ message: "Prospect deleted" });
    } catch (error) {
        console.error("Error deleting kidding prospect:", error);
        res.status(500).json({ message: "Error deleting kidding prospect" });
    }
});


// PUT /animals/:id  { name, birthday, color, status, sex }  (admin only)
app.put("/animals/:id", async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: "Not logged in" });
    }

    try {
        const { name, birthday, color, status, sex } = req.body;

        if (!name || !color || !/^\d{4}-\d{2}-\d{2}$/.test(birthday || "")
            || !ANIMAL_STATUSES.includes(status) || !ANIMAL_SEXES.includes(sex)) {
            return res.status(400).json({ message: "Invalid animal data" });
        }

        const ref = db.collection("Animals").doc(req.params.id);
        const doc = await ref.get();
        if (!doc.exists) {
            return res.status(404).json({ message: "Animal not found" });
        }

        await ref.update({
            name: String(name).trim(),
            birthday,
            color: String(color).trim(),
            status,
            sex
        });
        res.json({ message: "Animal updated" });
    } catch (error) {
        console.error("Error updating animal:", error);
        res.status(500).json({ message: "Error updating animal" });
    }
});

setGlobalOptions({ maxInstances: 10 });
exports.handler = onRequest((req, res) => app(req, res));