# WTFBench Rubric

An absolute, multi-dimensional rubric. Seven 0-4 dimensions are scored against public anchors and combined by fixed weights. C1-C5 are diagnostic risk flags only; they do not cap or modify the score. There is no format gate and no pairwise comparison.

## Scoring

anchor_score = ANCHORS[dimension_score]; dimension_contribution = anchor_score * dimension_weight
final_score = sum(anchor_score * dimension_weight for the seven dimensions); weights sum to 1.0
display_score = round(final_score, 1)

## Dimensions

- **Source fidelity** (evidence_model, weight 0.15): Does the report use the recognized source accurately, and does it distinguish canon from inference and estimate?
- **Framing & assumptions** (evidence_model, weight 0.12): Does the report state the question, scope, assumptions, and comparison conditions clearly?
- **Formalization** (evidence_model, weight 0.2): Does the report build a coherent model with explicit variables, rules or equations, and a causal chain?
- **Quantitative results** (evidence_model, weight 0.18): Are the quantitative results correct, traceable, uncertainty-aware, and responsive to the task?
- **Validation & sensitivity** (validation_insight, weight 0.12): Does the report test its conclusions against alternatives, parameter ranges, and failure modes?
- **Causal / policy insight** (validation_insight, weight 0.12): Does the report explain mechanisms, second-order effects, and policy or strategic implications beyond arithmetic?
- **Clarity & evidence** (validation_insight, weight 0.11): Is the report clear, well organized, properly referenced, and reproducible within the page limit?

## Bands

- **Fail** (0-14): No defensible operational model; critical failure or no report.
- **Weak** (15-29): Some work exists, but a major evidential gap prevents a defensible pass.
- **Partial** (30-44): A serious attempt with a demonstrable but limited model, evidence, or validation.
- **Competent** (45-59): A defensible report with traceable model and evidence; still limited by verification or scope.
- **Strong** (60-74): Well formalized, traceable, and validated; few material gaps.
- **Exemplary** (75-100): Exceptionally rigorous, source-verified, reproducible, and independently validated.
