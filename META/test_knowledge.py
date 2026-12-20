import unittest

from knowledge import Article, search


class KnowledgeTests(unittest.TestCase):
    def test_retrieval_filters_roles_and_workspaces_before_search(self):
        articles = [
            Article("Engineer call", "Visit instructions", frozenset({"ENGINEER"}), 1),
            Article("Owner call", "Visit confidential instructions", frozenset({"HOST"}), 1),
            Article("Other workspace", "Visit instructions", frozenset({"ENGINEER"}), 2),
        ]
        result = search(articles, "visit instructions", role="ENGINEER", workspace_id=1)
        self.assertEqual([article.title for article in result], ["Engineer call"])

    def test_no_matching_terms_returns_no_evidence(self):
        articles = [Article("Help", "Call instructions", frozenset({"ENGINEER"}), 1)]
        self.assertEqual(search(articles, "weather", role="ENGINEER", workspace_id=1), [])


if __name__ == "__main__":
    unittest.main()
