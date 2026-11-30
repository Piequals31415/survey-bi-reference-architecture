"""Statistical methods shared by the methods API and the evaluation."""

from importlib.metadata import version

from methods_core.attack import disclose, disclosure_rate
from methods_core.estimation import Estimate, domain_means, mean, pool_rubin, proportion
from methods_core.imputation import ImputationResult, complete_case, hot_deck, mice
from methods_core.missing import little_mcar_test, missing_patterns, missing_summary
from methods_core.privacy import DisclosureError, GateResult, apply_gate, check_output, tabulate
from methods_core.quality import flag_quality
from methods_core.scales import cronbach_alpha, csat, nps
from methods_core.weighting import RakingError, rake

__version__ = version("methods-core")

__all__ = [
    "DisclosureError",
    "Estimate",
    "GateResult",
    "ImputationResult",
    "RakingError",
    "apply_gate",
    "check_output",
    "complete_case",
    "cronbach_alpha",
    "csat",
    "disclose",
    "disclosure_rate",
    "domain_means",
    "flag_quality",
    "hot_deck",
    "little_mcar_test",
    "mean",
    "mice",
    "missing_patterns",
    "missing_summary",
    "nps",
    "pool_rubin",
    "proportion",
    "rake",
    "tabulate",
]
