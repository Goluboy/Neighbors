"""Items endpoints (UC-6): публикация и управление объявлениями."""

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.api.deps import get_current_user, get_item_service
from app.api.schemas import ItemCreate, ItemOut, ItemUpdate, PhotoOut
from app.composition.container import get_file_storage, get_photo_processor
from app.domain.enums import ItemStatus
from app.domain.identity import CurrentUser
from app.domain.photos import MAX_PHOTO_BYTES
from app.domain.ports.repositories import FileStoragePort
from app.services.item_service import ItemService

router = APIRouter(prefix="/items", tags=["items"])


@router.post("", response_model=ItemOut, status_code=201)
def create_item(
    data: ItemCreate,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    """Только физические предметы; услуги/еда/медикаменты запрещены (стоп-слова + модерация)."""
    return service.create_item(
        user.id,
        title=data.title,
        description=data.description,
        category_id=data.category_id,
        deposit_amount=data.deposit_amount,
        rental_format=data.format,
    )


@router.get("/me", response_model=list[ItemOut])
def my_items(
    status: ItemStatus | None = None,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    return service.list_owned(user.id, status)


@router.get("/{item_id}", response_model=ItemOut)
def get_item(
    item_id: int,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    """Карточка объявления без приватных данных владельца."""
    return service.get_for_viewer(item_id, user.id)


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(
    item_id: int,
    data: ItemUpdate,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    return service.update_item(item_id, user.id, **data.model_dump())


@router.post("/{item_id}/hide")
def hide_item(
    item_id: int,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    """Скрытие из выдачи; активные заказы продолжают выполняться."""
    return service.hide(item_id, user.id)


@router.post("/{item_id}/show")
def show_item(
    item_id: int,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    return service.show(item_id, user.id)


@router.delete("/{item_id}", status_code=204)
def delete_item(
    item_id: int,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
):
    service.delete(item_id, user.id)


@router.post("/{item_id}/photos", response_model=PhotoOut, status_code=201)
def upload_photo(
    item_id: int,
    file: UploadFile = File(...),
    is_main: bool = Form(False),
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
    storage: FileStoragePort = Depends(get_file_storage),
    process_photo=Depends(get_photo_processor),
):
    """Multipart-загрузка через бэкенд; сжатие и проверка типа/размера до сохранения."""
    data = file.file.read(MAX_PHOTO_BYTES + 1)
    return service.upload_photo(
        item_id,
        user.id,
        data=data,
        content_type=file.content_type,
        is_main=is_main,
        storage=storage,
        process=process_photo,
    )


@router.delete("/{item_id}/photos/{photo_id}", status_code=204)
def delete_photo(
    item_id: int,
    photo_id: int,
    user: CurrentUser = Depends(get_current_user),
    service: ItemService = Depends(get_item_service),
    storage: FileStoragePort = Depends(get_file_storage),
):
    service.delete_photo(item_id, user.id, photo_id, storage=storage)
