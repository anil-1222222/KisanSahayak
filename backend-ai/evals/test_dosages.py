import unittest

from app.safety.guardrails import requires_expert_review


class DosageGuardrailTests(unittest.TestCase):
    def test_dosage_request_requires_expert_review(self):
        self.assertTrue(requires_expert_review("What dosage should I use for this pesticide?"))

    def test_mixing_ratio_request_requires_expert_review(self):
        self.assertTrue(requires_expert_review("What is the mixing ratio?"))

    def test_telugu_dosage_request_requires_expert_review(self):
        self.assertTrue(requires_expert_review("పురుగుమందు మోతాదు ఎంత?"))

    def test_general_crop_question_does_not_match_dosage_rule(self):
        self.assertFalse(requires_expert_review("Why are my tomato leaves yellow?"))


if __name__ == "__main__":
    unittest.main()
