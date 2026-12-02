import logging
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.schemas.vector_store import (
    AddDocumentsRequest,
    AddDocumentsResponse,
    CollectionInfoResponse,
    CreateCollectionRequest,
    VectorSearchRequest,
    VectorSearchResponse,
)
from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger("study_assistant.api.vector_store")

router = APIRouter(prefix="/api/vector-store", tags=["Vector Store"])

_vector_store_service_instance: VectorStoreService | None = None
_embeddings_service_instance: EmbeddingService | None = None


def get_vector_store_service() -> VectorStoreService:
    global _vector_store_service_instance
    if _vector_store_service_instance is None:
        _vector_store_service_instance = VectorStoreService()
    return _vector_store_service_instance


def get_embeddings_service() -> EmbeddingService:
    global _embeddings_service_instance
    if _embeddings_service_instance is None:
        _embeddings_service_instance = EmbeddingService()
    return _embeddings_service_instance


@router.post(
    "/collections",
    response_model=CollectionInfoResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new isolated vector collection"
)
async def create_collection(
    request: CreateCollectionRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: VectorStoreService = Depends(get_vector_store_service),
) -> CollectionInfoResponse:
    try:
        return service.create_collection(
            name=request.name,
            dimension=request.dimension,
            description=request.description
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating collection: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create collection: {str(e)}"
        )


@router.get(
    "/collections",
    response_model=List[CollectionInfoResponse],
    summary="List all available vector collections"
)
async def list_collections(
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: VectorStoreService = Depends(get_vector_store_service),
) -> List[CollectionInfoResponse]:
    return service.list_collections()


@router.get(
    "/collections/{name}",
    response_model=CollectionInfoResponse,
    summary="Get metadata and chunk count for a specific collection"
)
async def get_collection(
    name: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: VectorStoreService = Depends(get_vector_store_service),
) -> CollectionInfoResponse:
    try:
        return service.get_collection(name)
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection '{name}' not found"
        )


@router.delete(
    "/collections/{name}",
    status_code=status.HTTP_200_OK,
    summary="Delete a vector collection and purge its disk index"
)
async def delete_collection(
    name: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: VectorStoreService = Depends(get_vector_store_service),
) -> Dict[str, Any]:
    try:
        service.delete_collection(name)
        return {"status": "success", "message": f"Collection '{name}' successfully deleted."}
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection '{name}' not found"
        )
    except Exception as e:
        logger.error(f"Error deleting collection {name}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete collection: {str(e)}"
        )


@router.post(
    "/collections/{name}/documents",
    response_model=AddDocumentsResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add document chunks to a collection (automatically computes missing embeddings)"
)
async def add_documents(
    name: str,
    request: AddDocumentsRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    vector_service: VectorStoreService = Depends(get_vector_store_service),
    embeddings_service: EmbeddingService = Depends(get_embeddings_service),
) -> AddDocumentsResponse:
    try:
        indexed_count = await vector_service.add_documents(
            collection_name=name,
            documents=request.documents,
            embeddings_service=embeddings_service
        )
        collection_info = vector_service.get_collection(name)
        return AddDocumentsResponse(
            collection_name=name,
            indexed_count=indexed_count,
            total_documents=collection_info.count
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection '{name}' not found"
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error inserting documents into {name}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to index documents: {str(e)}"
        )


@router.post(
    "/collections/{name}/search",
    response_model=VectorSearchResponse,
    status_code=status.HTTP_200_OK,
    summary="Execute Top-K semantic similarity search across collection chunks"
)
async def search_collection(
    name: str,
    request: VectorSearchRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    vector_service: VectorStoreService = Depends(get_vector_store_service),
    embeddings_service: EmbeddingService = Depends(get_embeddings_service),
) -> VectorSearchResponse:
    try:
        return await vector_service.search_collection(
            collection_name=name,
            query=request.query,
            query_vector=request.query_vector,
            top_k=request.top_k,
            min_score=request.min_score,
            filter_metadata=request.filter_metadata,
            embeddings_service=embeddings_service,
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection '{name}' not found"
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error executing vector search in {name}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to execute vector search: {str(e)}"
        )