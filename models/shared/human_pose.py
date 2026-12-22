# Poses a character built by human_rig.py: torso, legs, arms with exact reach, wrist twist and finger shapes.
# Import inside Blender; clip scripts in each model's src folder build on Human.
import math

from mathutils import Matrix, Quaternion, Vector

from posing import Pose, blend, turn

DIGITS = ("index", "middle", "ring", "pinky", "thumb")
SHAPES = {
    "relax": ((10, 16, 8), (14, 20, 10), (18, 24, 12), (22, 26, 14), (12, 4, 6, 10)),
    "grip": ((49, 43, 13), (59, 37, 27), (47, 45, 16), (20, 60, 0), (82, -34, -8, 51)),
    "rein": ((58, 62, 30), (64, 60, 32), (62, 62, 30), (56, 66, 30), (66, -16, 10, 44)),
    "open": ((-6, 6, 2), (-4, 8, 3), (0, 10, 4), (4, 14, 6), (4, 0, 2, 4)),
}


def spin_about(axis, degrees):
    return Quaternion(axis, math.radians(degrees)).to_matrix()


class Human(Pose):
    def __init__(self, rig):
        super().__init__(rig)
        self.hands = {"L": [("relax", 1)], "R": [("relax", 1)]}

    def rest_hand(self, n):
        x = (self.rig.tail[f"hand_{n}"] - self.rig.head[f"hand_{n}"]).normalized()
        y = Vector((0, -1, 0))
        y = (y - x * y.dot(x)).normalized()
        return Matrix((x, y, x.cross(y) * (1 if n == "L" else -1))).transposed()

    def palm(self, n, reach, thumb):
        y = Vector(thumb).normalized()
        x = Vector(reach)
        x = (x - y * x.dot(y)).normalized()
        return Matrix((x, y, x.cross(y) * (1 if n == "L" else -1))).transposed() @ self.rest_hand(n).transposed()

    def torso(self, yaw=0, twist=0, lean=0, bob=0, sway=0, breath=0, look=0, nod=0, shift=(0, 0)):
        self.spin("root", turn(0, 0, yaw))
        self.spin("hips", turn(lean * 0.3, sway * 0.5, 0), (shift[0], shift[1], bob))
        self.spin("spine", turn(lean * 0.4, -sway * 0.4, twist * 0.45))
        self.spin("chest", turn(lean * 0.3 - breath, -sway * 0.3, twist * 0.55))
        self.spin("neck", turn(nod * 0.4 + breath * 0.6 - lean * 0.5, 0, look * 0.42))
        self.spin("head", turn(nod * 0.6 - lean * 0.4, 0, look * 0.58))

    def legs(self, offsets):
        r = self.rot["root"]
        for n, s in (("L", 1), ("R", -1)):
            self.spin(f"thigh_{n}", Matrix.Identity(3))
            ankle = self.pos["root"] + r @ (self.rig.head[f"foot_{n}"] + Vector(offsets[n]))
            self.spin(f"shin_{n}", Matrix.Identity(3))
            end = self.limb(f"thigh_{n}", f"shin_{n}", ankle, r @ Vector((s * 0.25, -1, 0)))
            self.world(f"foot_{n}", r @ turn(0, 0, s * 0.1), end)

    def arm(self, n, target, hint, lift=0.0, hand=None, set_hand=1.0):
        s = 1 if n == "L" else -1
        self.spin(f"clavicle_{n}", turn(0, -s * lift, 0))
        self.spin(f"upperarm_{n}", Matrix.Identity(3))
        self.spin(f"forearm_{n}", Matrix.Identity(3))
        wrist = self.limb(f"upperarm_{n}", f"forearm_{n}", target, hint)
        follow = self.rot[f"forearm_{n}"]
        self.world(f"hand_{n}", follow if hand is None else blend(follow, hand, set_hand), wrist)
        bone, palm = f"forearm_{n}", f"hand_{n}"
        along = (self.rot[bone] @ (self.rig.tail[bone] - self.rig.head[bone])).normalized()
        q = (self.rot[palm] @ self.rot[bone].transposed()).to_quaternion()
        q = -q if q.w < 0 else q
        angle = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(along), q.w)
        self.rot[bone] = Quaternion(along, angle * 0.6).to_matrix() @ self.rot[bone]
        self.spin(f"grip_{n}", Matrix.Identity(3))

    def hang(self, name, count, sway):
        for i in range(1, count + 1):
            bone = f"{name}{i}"
            parent = self.rig.parent[bone]
            at = self.pos[parent] + self.rot[parent] @ (self.rig.head[bone] - self.rig.head[parent])
            self.world(bone, sway(i), at)

    def curl_fingers(self):
        for n, parts in self.hands.items():
            total = sum(w for _, w in parts)
            axes = self.rest_hand(n)
            toward = axes.col[2]
            for k, digit in enumerate(DIGITS):
                angles = [sum(SHAPES[shape][k][j] * w for shape, w in parts) / total for j in range(4 if digit == "thumb" else 3)]
                for i in range(3):
                    bone = f"{digit}{i + 1}_{n}"
                    along = (self.rig.tail[bone] - self.rig.head[bone]).normalized()
                    if digit == "thumb":
                        m = spin_about(along.cross((toward * 0.35 - axes.col[1] * 0.94)).normalized(), angles[i + 1])
                        if i == 0:
                            m = spin_about(axes.col[0], angles[0] * (1 if n == "L" else -1)) @ m
                    else:
                        m = spin_about(along.cross(toward).normalized(), angles[i])
                    self.spin(bone, m)
