import evaluation
import methods_core


def test_evaluation_uses_shared_methods_core():
    assert methods_core.__version__ == evaluation.METHODS_CORE_VERSION
