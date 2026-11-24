from typing import Literal

import methods_core
from fastapi import FastAPI
from pydantic import BaseModel


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    methods_core_version: str


app = FastAPI(title="Methods API", version=methods_core.__version__)


@app.get("/health")
def health() -> Health:
    return Health(methods_core_version=methods_core.__version__)
