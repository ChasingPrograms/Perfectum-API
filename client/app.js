/* ==========================================
   GOAL LISTS (main page)
   ========================================== */

// Fetches the Active (archived = false) or Inactive (archived = true) goals
// and builds one row per goal.
async function loadGoals(archived){
    const response = await fetch(`/goals?archived=${archived}`);
    const goals = await response.json();
    const list = archived ? document.getElementById("inactiveList") : document.getElementById("activeList");
    list.replaceChildren();

    for(const goal of goals){


        // Row
        const liElement = document.createElement("li");
        liElement.classList.add("goalRow");

        // Goal info: title and "N Subgoals"
        const goalInfo = document.createElement("div");
        goalInfo.classList.add("goalInfo");
        const title = document.createElement("h3");
        title.textContent = goal.title;
        const subCount = document.createElement("p");
        subCount.classList.add("subCount");
        subCount.textContent = `${goal.subGoals.length} Subgoals`;
        goalInfo.append(title, subCount);
        liElement.append(goalInfo);

        // Progress bar: track, fill and "x out of n" text
        const track = document.createElement("div");
        track.classList.add("progressTrack");
        const fill = document.createElement("div");
        fill.classList.add("progressFill");
        const percentage = (goal.progress.completed / goal.progress.total) * 100;
        fill.style.width = `${percentage}%`;

        // Red cap when no sub-goals are done
        if(goal.progress.completed === 0){
            fill.classList.add("notStarted");
        }

        const progressText = document.createElement("span");
        progressText.classList.add("progressText");
        progressText.textContent = `${goal.progress.completed} out of ${goal.progress.total} subgoals completed`;
        track.append(fill, progressText);

        // Completed goal: "Completed: <date>" and a full bar
        if(goal.completedAt){
            const comDate = document.createElement("div");
            comDate.classList.add("completedDate");

            const comTime = document.createElement("time");
            comTime.setAttribute("datetime", goal.completedAt);
            const dateObj = new Date(goal.completedAt);
            const options = { day: "numeric", month: "short", year: "numeric" };
            comTime.textContent = dateObj.toLocaleDateString(undefined, options);
            comDate.append("Completed: ", comTime);
            liElement.append(comDate);

            fill.classList.add("complete");
        }

        // The track goes after the date, so the date sits before the bar
        liElement.append(track);

        // >>> button
        const goalButton = document.createElement("button");
        goalButton.classList.add("pillButton");
        goalButton.setAttribute("aria-label", "Open Goal");
        goalButton.textContent = ">>>";
        liElement.append(goalButton);

        // >>> opens the goal pop-up (Active goals only; Inactive gets its own pop-up later)
        if(!archived){
            goalButton.addEventListener("click", async () => {
                // Fetch the latest version of this goal (the row's copy can be out of date)
                const res = await fetch(`/goals/${goal._id}`);
                const data = await res.json();

                // Fill the pop-up first, then show it
                goalTitleField.value = data.title;
                goalDescField.value = data.description;
                goalModal.showModal();
            });
        }

        list.append(liElement);
    }

    // Empty-state message when the list has no goals
    const emptyState = archived ? document.getElementById("emptyInactive") : document.getElementById("emptyActive");
    emptyState.hidden = goals.length >= 1;
}

loadGoals(false);
loadGoals(true);


/* ==========================================
   NEW-GOAL POP-UP: OPEN AND CLOSE
   ========================================== */

const openNewGoalButton = document.getElementById("addNewGoal");
const closeNewGoalButton = document.getElementById("closeNewGoalModal");
const newGoalModal = document.getElementById("openNewGoalModal");

openNewGoalButton.addEventListener("click", () => {
    newGoalModal.showModal();
});

closeNewGoalButton.addEventListener("click", () => {
    newGoalModal.close();
});


/* ==========================================
   NEW-GOAL POP-UP: CHARACTER COUNTERS
   ========================================== */

// Title (max 100)
const titleField = document.getElementById("newGoalTitle");
const titleCount = newGoalModal.querySelector(".titleCounter");

titleField.addEventListener("input", () => {
    titleCount.textContent = `(${titleField.value.length}/100)`;
    titleCount.classList.toggle("textLimit", titleField.value.length === 100);
});

// Description (max 500)
const descField = document.getElementById("newGoalDescription");
const descCount = newGoalModal.querySelector(".descCounter");

descField.addEventListener("input", () => {
    descCount.textContent = `(${descField.value.length}/500)`;
    descCount.classList.toggle("textLimit", descField.value.length === 500);
});


/* ==========================================
   NEW-GOAL POP-UP: SUB-GOAL ROWS
   ========================================== */

const newSubButton = document.getElementById("addNewSub");
const subList = document.getElementById("subList");
const emptySubState = document.getElementById("emptySub");

newSubButton.addEventListener("click", () => {
    // Stop at the API's limit of 20 sub-goals
    if(subList.children.length >= 20){
        return;
    }

    // Row with a title field
    const liElement = document.createElement("li");
    liElement.classList.add("subRow");
    const subInput = document.createElement("input");
    subInput.setAttribute("type", "text");
    subInput.setAttribute("maxlength", "100");

    // ✕ button removes the row
    const removeSubButton = document.createElement("button");
    removeSubButton.setAttribute("type", "button");
    removeSubButton.classList.add("removeSubButton");
    removeSubButton.setAttribute("aria-label", "Remove Subgoal");
    removeSubButton.textContent = "✕";
    removeSubButton.addEventListener("click", () => {
        liElement.remove();
        emptySubState.hidden = subList.children.length >= 1;
    });

    liElement.append(subInput, removeSubButton);
    subList.append(liElement);
    subInput.focus();
    emptySubState.hidden = true;

    // Clicking away from an empty field removes the row
    subInput.addEventListener("blur", () => {
        if(subInput.value.trim() === ""){
            liElement.remove();
            emptySubState.hidden = subList.children.length >= 1;
        }
    });
});


/* ==========================================
   NEW-GOAL POP-UP: SAVE
   ========================================== */

const newGoalForm = document.getElementById("newGoalForm");
const errorMessage = document.getElementById("goalError");

newGoalForm.addEventListener("submit", async (event) => {
    // Stop the browser reloading the page
    event.preventDefault();

    // Hide any old error while this save is sent
    errorMessage.hidden = true;

    // Collect the title, description and every sub-goal title
    const goalTitle = titleField.value;
    const goalDesc = descField.value;
    const subGoals = [];
    for(const subInput of subList.querySelectorAll("input")){
        subGoals.push(subInput.value);
    }

    // Send the new goal to the API
    const response = await fetch("/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: goalTitle, description: goalDesc, subGoals: subGoals })
    });

    if(response.ok){
        // Saved: close the pop-up and show the new goal in Your Goals
        newGoalModal.close();
        loadGoals(false);

        // Clear the pop-up for next time
        newGoalForm.reset();
        subList.replaceChildren();
        emptySubState.hidden = false;
        titleCount.textContent = "(0/100)";
        titleCount.classList.remove("textLimit");
        descCount.textContent = "(0/500)";
        descCount.classList.remove("textLimit");
        errorMessage.textContent = "";
    } else {
        // Failed: keep the pop-up open with what the user typed,
        // and show the API's message (for example "Invalid title input")
        const data = await response.json();
        errorMessage.textContent = data.error;
        errorMessage.hidden = false;
    }
});


/* ==========================================
   GOAL POP-UP: OPEN AND CLOSE
   Each >>> button fetches its goal and opens it (see loadGoals)
   ========================================== */

const goalModal = document.getElementById("openGoalModal");
const closeGoalButton = document.getElementById("closeGoalModal");

// Fields filled in by each >>> click
const goalTitleField = document.getElementById("goalTitle");
const goalDescField = document.getElementById("goalDescription");

closeGoalButton.addEventListener("click", () => {
    goalModal.close();
});
