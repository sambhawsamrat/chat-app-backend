const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = require("socket.io")(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});


let waitingUser = null;

io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("findPartner", () => {
        if (waitingUser) {
            // Create private room
            const room = `${socket.id}#${waitingUser.id}`;

            socket.join(room);
            waitingUser.join(room);

            socket.partner = waitingUser.id;
            waitingUser.partner = socket.id;

            socket.emit("matched");
            waitingUser.emit("matched");

            waitingUser = null;
        } else {
            waitingUser = socket;
        }
    });

    socket.on("message", (msg) => {
        if (socket.partner) {
            io.to(socket.id).emit("message", { from: "You", text: msg });
            io.to(socket.partner).emit("message", { from: "Stranger", text: msg });
        }
    });

    socket.on("disconnect", () => {
        if (waitingUser && waitingUser.id === socket.id) {
            waitingUser = null;
        }

        if (socket.partner) {
            io.to(socket.partner).emit("partnerDisconnected");
            const partnerSocket = io.sockets.sockets.get(socket.partner);
            if (partnerSocket) partnerSocket.partner = null;
        }
    });

    socket.on("next", () => {
        if (socket.partner) {
            io.to(socket.partner).emit("partnerDisconnected");

            const partnerSocket = io.sockets.sockets.get(socket.partner);
            if (partnerSocket) {
                partnerSocket.partner = null;
            }

            socket.partner = null;
        }

        socket.emit("waiting");
        if (waitingUser) {
            socket.emit("waiting");
        } else {
            waitingUser = socket;
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

