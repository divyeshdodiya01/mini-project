//Imports
const express = require("express");
const path = require("path");
const userModel = require("./model/user");
const postModel = require("./model/post");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const upload = require("./config/multerconfig");
const app = express();

//Variables
const PORT = 3000;

//view Engine for Serverside Rendering
app.set("view engine", "ejs");

//Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "/public")));
app.use(cookieParser());

//Routes

app.get("/", (req, res) => {
  res.render("index", { error: null });
});

app.get("/profile", IsLoggedIn, async (req, res) => {
  let user = await userModel
    .findOne({ email: req.user.email })
    .populate("posts");

  res.render("profile", { user });
});

app.get("/profile/upload", IsLoggedIn, async (req, res) => {
  res.render("uploadpictures");
});

app.get("/login", (req, res) => {
  res.render("login", { error: null });
});

app.get("/edit/:id", async (req, res) => {
  let post = await postModel.findOne({ _id: req.params.id });

  res.render("edit", { post });
});

app.get("/like/:id", IsLoggedIn, async (req, res) => {
  let post = await postModel.findOne({ _id: req.params.id });

  if (post.like.indexOf(req.user.userid) === -1) {
    post.like.push(req.user.userid);
  } else {
    post.like.splice(post.like.indexOf(req.user.userid), 1);
  }
  await post.save();

  res.redirect("/profile");
});

app.post(
  "/upload",
  IsLoggedIn,
  upload.single("profilepic"),
  async (req, res) => {
    let user = await userModel.findOne({ email: req.user.email });
    user.profilepic = req?.file.filename;
    await user.save();
    res.redirect("/profile");
  }
);

app.post("/update/:id", async (req, res) => {
  let post = await postModel.findByIdAndUpdate(
    { _id: req.params.id },
    { content: req.body.content }
  );
  res.redirect("/profile");
});

app.post("/register", async (req, res) => {
  const { username, name, email, password, age } = req.body;

  let user = await userModel.findOne({ email });
  if (user) {
    return res.render("index", { error: "User is Already Registered.." });
  }

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let user = await userModel.create({
        username,
        name,
        email,
        password: hash,
        age,
      });
      const token = jwt.sign({ email, userid: user._id }, "shhhh");
      res.cookie("token", token);
      res.redirect("/profile");
    });
  });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  let user = await userModel.findOne({ email });
  if (!user) {
    return res.render("login", { error: "Something Went Wrong..." });
  }
  bcrypt.compare(password, user.password, (err, result) => {
    if (result) {
      let token = jwt.sign({ email: email, userid: user._id }, "shhhh");
      res.cookie("token", token);
      res.redirect("/profile");
    } else {
      res.render("login", { error: "Something Went Wrong..." });
    }
  });
});

app.post("/post", IsLoggedIn, async (req, res) => {
  const { content } = req.body;
  let user = await userModel.findOne({ email: req.user.email });
  if (!user) return res.redirect("/login");

  const post = await postModel.create({
    userid: user._id,
    content,
  });

  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile");
});

function IsLoggedIn(req, res, next) {
  let token = req.cookies.token;
  if (!token) {
    return res.redirect("/login");
  } else {
    let data = jwt.verify(token, "shhhh");
    req.user = data;
    next();
  }
}

app.listen(`${PORT}`, () => {
  console.log(`Server is started on ${PORT}`);
});
