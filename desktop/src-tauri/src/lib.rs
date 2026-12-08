use openboard_core::{
    Cycle, ImportMode, ImportSummary, Lane, Module, NewProject, Pin, PinKind, Project,
    ProjectStore, SearchResults, TaskChange, TaskItem, TaskLabel, TaskStatus,
};
use std::sync::Arc;
use tauri::State;

pub struct AppState {
    pub store: Arc<ProjectStore>,
}

fn err_str(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
fn list_projects(state: State<AppState>, include_archived: bool) -> Result<Vec<Project>, String> {
    state.store.projects(include_archived).map_err(err_str)
}

#[tauri::command]
fn create_project(state: State<AppState>, name: String) -> Result<Project, String> {
    state.store.create_project(name).map_err(err_str)
}

#[tauri::command]
fn create_project_from(state: State<AppState>, draft: NewProject) -> Result<Project, String> {
    state.store.create_project_from(draft).map_err(err_str)
}

#[tauri::command]
fn suggest_project_key(state: State<AppState>, name: String) -> Result<String, String> {
    state.store.suggest_project_key(name).map_err(err_str)
}

#[tauri::command]
fn rename_project(state: State<AppState>, id: String, name: String) -> Result<Project, String> {
    state.store.rename_project(id, name).map_err(err_str)
}

#[tauri::command]
fn update_project(state: State<AppState>, project: Project) -> Result<Project, String> {
    state.store.update_project(project).map_err(err_str)
}

#[tauri::command]
fn move_project(state: State<AppState>, id: String, index: u32) -> Result<Vec<Project>, String> {
    state.store.move_project(id, index).map_err(err_str)
}

#[tauri::command]
fn set_project_archived(
    state: State<AppState>,
    id: String,
    archived: bool,
) -> Result<Project, String> {
    state.store.set_project_archived(id, archived).map_err(err_str)
}

#[tauri::command]
fn delete_project(state: State<AppState>, id: String) -> Result<(), String> {
    state.store.delete_project(id).map_err(err_str)
}

#[tauri::command]
fn list_lanes(state: State<AppState>, project_id: String) -> Result<Vec<Lane>, String> {
    state.store.lanes(project_id).map_err(err_str)
}

#[tauri::command]
fn create_lane(
    state: State<AppState>,
    project_id: String,
    name: String,
    status: TaskStatus,
) -> Result<Lane, String> {
    state.store.create_lane(project_id, name, status).map_err(err_str)
}

#[tauri::command]
fn rename_lane(state: State<AppState>, id: String, name: String) -> Result<Lane, String> {
    state.store.rename_lane(id, name).map_err(err_str)
}

#[tauri::command]
fn set_lane_status(
    state: State<AppState>,
    id: String,
    status: TaskStatus,
) -> Result<Lane, String> {
    state.store.set_lane_status(id, status).map_err(err_str)
}

#[tauri::command]
fn move_lane(state: State<AppState>, id: String, index: u32) -> Result<Vec<Lane>, String> {
    state.store.move_lane(id, index).map_err(err_str)
}

#[tauri::command]
fn delete_lane(
    state: State<AppState>,
    id: String,
    move_tasks_to: String,
) -> Result<(), String> {
    state.store.delete_lane(id, move_tasks_to).map_err(err_str)
}

#[tauri::command]
fn list_tasks(state: State<AppState>, project_id: String) -> Result<Vec<TaskItem>, String> {
    state.store.tasks(project_id).map_err(err_str)
}

#[tauri::command]
fn create_task(
    state: State<AppState>,
    lane_id: String,
    title: String,
    at_top: bool,
) -> Result<TaskItem, String> {
    state.store.create_task(lane_id, title, at_top).map_err(err_str)
}

#[tauri::command]
fn update_task(state: State<AppState>, task: TaskItem) -> Result<TaskItem, String> {
    state.store.update_task(task).map_err(err_str)
}

#[tauri::command]
fn move_task(
    state: State<AppState>,
    id: String,
    lane_id: String,
    index: u32,
) -> Result<TaskItem, String> {
    state.store.move_task(id, lane_id, index).map_err(err_str)
}

#[tauri::command]
fn set_task_status(
    state: State<AppState>,
    id: String,
    status: TaskStatus,
) -> Result<TaskItem, String> {
    state.store.set_task_status(id, status).map_err(err_str)
}

#[tauri::command]
fn delete_task(state: State<AppState>, id: String) -> Result<(), String> {
    state.store.delete_task(id).map_err(err_str)
}

#[tauri::command]
fn archive_task(state: State<AppState>, id: String) -> Result<TaskItem, String> {
    state.store.archive_task(id).map_err(err_str)
}

#[tauri::command]
fn restore_task(state: State<AppState>, id: String) -> Result<TaskItem, String> {
    state.store.restore_task(id).map_err(err_str)
}

#[tauri::command]
fn archived_tasks(state: State<AppState>, project_id: String) -> Result<Vec<TaskItem>, String> {
    state.store.archived_tasks(project_id).map_err(err_str)
}

#[tauri::command]
fn task_history(state: State<AppState>, task_id: String) -> Result<Vec<TaskChange>, String> {
    state.store.task_history(task_id).map_err(err_str)
}

#[tauri::command]
fn list_labels(state: State<AppState>, project_id: String) -> Result<Vec<TaskLabel>, String> {
    state.store.labels(project_id).map_err(err_str)
}

#[tauri::command]
fn create_label(
    state: State<AppState>,
    project_id: String,
    name: String,
    color: String,
) -> Result<TaskLabel, String> {
    state.store.create_label(project_id, name, color).map_err(err_str)
}

#[tauri::command]
fn update_label(state: State<AppState>, label: TaskLabel) -> Result<TaskLabel, String> {
    state.store.update_label(label).map_err(err_str)
}

#[tauri::command]
fn delete_label(state: State<AppState>, id: String) -> Result<(), String> {
    state.store.delete_label(id).map_err(err_str)
}

#[tauri::command]
fn set_task_labels(
    state: State<AppState>,
    task_id: String,
    label_ids: Vec<String>,
) -> Result<TaskItem, String> {
    state.store.set_task_labels(task_id, label_ids).map_err(err_str)
}

#[tauri::command]
fn list_modules(state: State<AppState>, project_id: String) -> Result<Vec<Module>, String> {
    state.store.modules(project_id).map_err(err_str)
}

#[tauri::command]
fn create_module(
    state: State<AppState>,
    project_id: String,
    name: String,
    description: String,
) -> Result<Module, String> {
    state.store
        .create_module(project_id, name, description)
        .map_err(err_str)
}

#[tauri::command]
fn update_module(state: State<AppState>, module: Module) -> Result<Module, String> {
    state.store.update_module(module).map_err(err_str)
}

#[tauri::command]
fn delete_module(state: State<AppState>, id: String) -> Result<(), String> {
    state.store.delete_module(id).map_err(err_str)
}

#[tauri::command]
fn list_cycles(state: State<AppState>, project_id: String) -> Result<Vec<Cycle>, String> {
    state.store.cycles(project_id).map_err(err_str)
}

#[tauri::command]
fn create_cycle(
    state: State<AppState>,
    project_id: String,
    name: String,
    start_date: String,
    end_date: String,
) -> Result<Cycle, String> {
    state
        .store
        .create_cycle(project_id, name, start_date, end_date)
        .map_err(err_str)
}

#[tauri::command]
fn delete_cycle(state: State<AppState>, id: String) -> Result<(), String> {
    state.store.delete_cycle(id).map_err(err_str)
}

#[tauri::command]
fn list_pins(state: State<AppState>, project_id: String) -> Result<Vec<Pin>, String> {
    state.store.pins(project_id).map_err(err_str)
}

#[tauri::command]
fn pin_item(state: State<AppState>, kind: PinKind, item_id: String) -> Result<Pin, String> {
    state.store.pin_item(kind, item_id).map_err(err_str)
}

#[tauri::command]
fn unpin_item(state: State<AppState>, kind: PinKind, item_id: String) -> Result<(), String> {
    state.store.unpin_item(kind, item_id).map_err(err_str)
}

#[tauri::command]
fn search(state: State<AppState>, query: String, limit: u32) -> Result<SearchResults, String> {
    state.store.search(query, limit).map_err(err_str)
}

#[tauri::command]
fn export_all_json(state: State<AppState>) -> Result<String, String> {
    state.store.export_json().map_err(err_str)
}

#[tauri::command]
fn export_project_json(state: State<AppState>, project_id: String) -> Result<String, String> {
    state.store.export_project_json(project_id).map_err(err_str)
}

#[tauri::command]
fn import_json(
    state: State<AppState>,
    json: String,
    mode: ImportMode,
) -> Result<ImportSummary, String> {
    state.store.import_json(json, mode).map_err(err_str)
}

#[tauri::command]
fn get_task_meta(state: State<AppState>, task_id: String) -> Result<String, String> {
    state.store.get_task_meta(task_id).map_err(err_str)
}

#[tauri::command]
fn set_task_meta(state: State<AppState>, task_id: String, json: String) -> Result<(), String> {
    state.store.set_task_meta(task_id, json).map_err(err_str)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let store_path = openboard_core::cli::default_store_path();
    let store = ProjectStore::open(store_path.to_string_lossy().into_owned())
        .expect("Failed to open OpenBoard SQLite store");

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppState { store })
        .invoke_handler(tauri::generate_handler![
            list_projects,
            create_project,
            create_project_from,
            suggest_project_key,
            rename_project,
            update_project,
            move_project,
            set_project_archived,
            delete_project,
            list_lanes,
            create_lane,
            rename_lane,
            set_lane_status,
            move_lane,
            delete_lane,
            list_tasks,
            create_task,
            update_task,
            move_task,
            set_task_status,
            delete_task,
            archive_task,
            restore_task,
            archived_tasks,
            task_history,
            list_labels,
            create_label,
            update_label,
            delete_label,
            set_task_labels,
            list_modules,
            create_module,
            update_module,
            delete_module,
            list_cycles,
            create_cycle,
            delete_cycle,
            list_pins,
            pin_item,
            unpin_item,
            search,
            export_all_json,
            export_project_json,
            import_json,
            get_task_meta,
            set_task_meta,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
