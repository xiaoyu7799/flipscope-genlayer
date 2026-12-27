"""Exercise synthetic model responses offline. The host double does not emulate GenVM."""
import json
import sys
import unittest

from types import ModuleType, SimpleNamespace



class Return:
    def __init__(self, result):
        self.calldata = result


def consensus(leader, validator):
    proposed = leader()
    assert validator(Return(proposed))
    assert not validator(Return("null"))
    assert not validator(ValueError())
    return proposed


host = ModuleType("genlayer")
host.gl = SimpleNamespace(
    Contract=object,
    public=SimpleNamespace(view=lambda f: f, write=lambda f: f),
    vm=SimpleNamespace(UserError=ValueError, Return=Return, run_nondet_unsafe=consensus),
    nondet=SimpleNamespace(),
    message=SimpleNamespace(sender_address=SimpleNamespace()),
)
host.TreeMap = dict
host.u32 = int
sys.modules["genlayer"] = host
import contract as c


class Behavior(unittest.TestCase):
    def setUp(self):
        self.app = c.FlipScope()
        self.app.archive = {}
        self.sign("a")

    def sign(self, name):
        host.gl.message.sender_address.as_hex = name

    def output(self, **fields):
        host.gl.nondet.exec_prompt = lambda *args, **kwargs: fields

    def record(self):
        return json.loads(self.app.inspect(1))

    def test_invalid_ballot(self):
        for value in [{}, {"x": True}, {"x": "yes", "extra": 1}]:
            self.output(**value)
            with self.assertRaises(ValueError):
                c.ballot("", {}, {"x": ["yes"]})

    def test_validator_divergence(self):
        values = iter([{"x": "yes"}, {"x": "no"}])
        host.gl.nondet.exec_prompt = lambda *args, **kwargs: next(values)
        with self.assertRaises(AssertionError):
            c.ballot("", {}, {"x": ["yes", "no"]})


    def test_export(self):
        self.output(seed="A", rewrite="A", flip="B", edit="MINIMAL")
        self.app.probe("v1", "open", "close", "open it", "unseal it", "close it", "ABB")
        self.assertEqual(self.record()["faults"], [1])
        self.assertEqual(json.loads(self.app.export_case(1))["labels"], list("AAB"))

    def test_gate(self):
        for labels, edit, state in [("BBA","MINIMAL","PASS"), ("AAA","MINIMAL","INVALID_SUITE"),
                                    ("BBA","BROAD","INVALID_SUITE"), ("BBA","UNKNOWN","REVIEW")]:
            self.assertEqual(c.gate(list(labels), edit, "BBA"), (state, []))

    def test_excluded(self):
        self.output(seed="A", rewrite="B", flip="B", edit="MINIMAL")
        self.app.probe("test", "a", "b", "x", "y", "z", "AAB")
        with self.assertRaises(ValueError):
            self.app.export_case(1)

    def test_bad_route(self):
        with self.assertRaises(ValueError):
            self.app.probe("v1", "a", "b", "x", "y", "z", "ABC")

    def test_invalid_reasons_converge(self):
        values = iter([dict(seed="A", rewrite="B", flip="B", edit="MINIMAL"),
                       dict(seed="A", rewrite="A", flip="B", edit="BROAD")])
        host.gl.nondet.exec_prompt = lambda *args, **kwargs: next(values)
        self.app.probe("v", "a", "b", "x", "y", "z", "AAB")
        self.assertEqual(self.record()["state"], "INVALID_SUITE")
        self.assertEqual(self.record()["expected"], ["-"] * 3)

    def test_valid_and_review_boundaries(self):
        a = c.admissible
        self.assertNotEqual(a(["A","A","B","MINIMAL"]), a(["B","B","A","MINIMAL"]))
        self.assertNotEqual(a(["A","A","B","UNKNOWN"]), a(["B","B","A","BROAD"]))
        self.assertNotEqual(a(["A","A","B","MINIMAL"]), a(["A","A","B","BROAD"]))
