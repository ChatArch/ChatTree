import json
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'web'))
from compose_trees import compose


def demo():
    row = dict(title='Same', topic='Work', date='2026-07-03', summary='One', tags=['demo'])
    return [dict(row, id='one', related=['two']), dict(row, id='two')]


def test_same_titles_are_not_identity():
    raw = json.dumps(demo())
    records = compose({'Studio': raw, 'Notebook': raw}, primary='Studio')
    by_id = {e['id']:e for e in records}
    assert len(by_id) == 4
    assert by_id['one']['related'] == ['two']
    assert by_id['notebook--one']['related'] == ['notebook--two']
    assert by_id['notebook--two']['machine'] == 'Notebook'


def test_refuse_out_of_scope_and_ambiguous_input():
    rows = demo()
    with pytest.raises(ValueError):
        compose({'Studio':json.dumps(rows[:1])}, 'Studio')
    raw = json.dumps(rows)
    with pytest.raises(ValueError):
        compose({'Studio':raw, 'studio':raw}, 'Studio')
    rows[0]['path'] = 'non-display-field'
    with pytest.raises(ValueError):
        compose({'Studio':json.dumps(rows)}, 'Studio')


def test_empty_tags_and_markdown():
    rows = demo()
    rows[1].update(tags=[], body="### Note\n\n- One")
    projected = compose({"Studio": json.dumps(rows)}, "Studio")
    assert projected[1]["tags"] == [] and projected[1]["body"] == rows[1]["body"]
    for bad in (["arbitrary"], " ", "x" * 16001):
        rows[1]["body"] = bad
        with pytest.raises(ValueError):
            compose({"Studio": json.dumps(rows)}, "Studio")
