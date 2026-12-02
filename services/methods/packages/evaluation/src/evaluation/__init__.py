"""Simulation experiment; evaluates the same methods-core the API ships."""

import os

# One BLAS thread per process: parallelism comes from the worker processes. Set before
# numpy is imported (via methods_core), otherwise the setting has no effect.
for _var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_var, "1")

from methods_core import __version__ as METHODS_CORE_VERSION  # noqa: E402

__all__ = ["METHODS_CORE_VERSION"]
